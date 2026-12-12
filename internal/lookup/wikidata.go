// Package lookup fetches public Wikidata items only after explicit user actions.
// It has no access to the local library.
package lookup

import (
	"context"
	"encoding/json"
	"errors"
	"io"
	"net/http"
	"net/url"
	"regexp"
	"slices"
	"strings"
	"sync"
	"time"
	"unicode"
	"unicode/utf8"
)

type Candidate struct {
	ID          string `json:"id"`
	Title       string `json:"title"`
	Description string `json:"description"`
}
type Details struct {
	Candidate
	Original string   `json:"original"`
	Creator  string   `json:"creator"`
	Year     string   `json:"year"`
	Tags     []string `json:"tags"`
	Kind     string   `json:"kind"`
}

// The permission and the last search results only live for this session.
type Session struct {
	mu        sync.Mutex
	enabled   bool
	results   map[string]Candidate
	active    context.Context
	cancel    context.CancelFunc
	transport http.RoundTripper
}

func (s *Session) Enable(on bool) {
	s.mu.Lock()
	defer s.mu.Unlock()
	s.enabled = on
	s.clear()
}
func (s *Session) clear() {
	if s.cancel != nil {
		s.cancel()
	}
	s.active, s.cancel, s.results = nil, nil, nil
}
func (s *Session) Clear() {
	s.mu.Lock()
	defer s.mu.Unlock()
	s.clear()
}

var unavailable = errors.New("无法获取资料")
var yearDate = regexp.MustCompile("^\\+[0-9]{4}-")
var itemID = regexp.MustCompile("^Q[1-9][0-9]{0,11}$")

func (s *Session) begin(id string) (context.Context, Candidate, error) {
	s.mu.Lock()
	defer s.mu.Unlock()
	c, ok := s.results[id]
	if !s.enabled || s.active != nil || (id != "" && !ok) {
		return nil, c, unavailable
	}
	if id == "" {
		s.results = nil
	}
	s.active, s.cancel = context.WithTimeout(context.Background(), 14*time.Second)
	return s.active, c, nil
}
func (s *Session) finish(ctx context.Context, results []Candidate) bool {
	s.mu.Lock()
	defer s.mu.Unlock()
	if ctx != s.active {
		return false
	}
	valid := ctx.Err() == nil
	s.cancel()
	s.active, s.cancel = nil, nil
	if results != nil && valid {
		s.results = make(map[string]Candidate)
		for _, c := range results {
			s.results[c.ID] = c
		}
	}
	return valid
}

const maxBytes = 4 << 20

type response struct {
	Error    json.RawMessage `json:"error"`
	Search   []struct{ ID, Label, Description string }
	Entities map[string]entity
}
type entity struct {
	Labels map[string]struct{ Value string }
	Claims map[string][]struct {
		Rank     string
		Mainsnak struct {
			Datavalue struct{ Value json.RawMessage }
		}
	}
}
type value struct {
	ID, Text, Time string
	Precision      int
}

func (e entity) values(key string) []value {
	var found []value
	for _, claim := range e.Claims[key] {
		var v value
		if claim.Rank != "deprecated" && json.Unmarshal(claim.Mainsnak.Datavalue.Value, &v) == nil {
			found = append(found, v)
		}
	}
	return found
}
func (s *Session) get(ctx context.Context, q url.Values) (response, error) {
	var data response
	q.Set("format", "json")
	req, err := http.NewRequestWithContext(ctx, http.MethodGet, "https://www.wikidata.org/w/api.php?"+q.Encode(), nil)
	if err != nil {
		return data, unavailable
	}
	req.Header.Set("User-Agent", "Afterglow/1.5.0-dev.6 (personal Windows catalog; manual lookup)")
	client := http.Client{Transport: s.transport, CheckRedirect: func(*http.Request, []*http.Request) error { return http.ErrUseLastResponse }}
	res, err := client.Do(req)
	if err != nil {
		return data, unavailable
	}
	defer res.Body.Close()
	if res.StatusCode != http.StatusOK {
		return data, unavailable
	}
	b, err := io.ReadAll(io.LimitReader(res.Body, maxBytes+1))
	if err != nil || len(b) > maxBytes || json.Unmarshal(b, &data) != nil || len(data.Error) > 0 {
		return response{}, unavailable
	}
	return data, nil
}
func plain(v string, limit int) string {
	v = strings.TrimSpace(v)
	if utf8.RuneCountInString(v) > limit {
		return ""
	}
	return strings.Map(func(r rune) rune {
		if unicode.IsControl(r) || unicode.In(r, unicode.Cf) {
			return -1
		}
		return r
	}, v)
}
func (s *Session) Search(term string) ([]Candidate, error) {
	term = plain(term, 100)
	if term == "" {
		return nil, unavailable
	}
	ctx, _, err := s.begin("")
	if err != nil {
		return nil, err
	}
	data, err := s.get(ctx, url.Values{"action": {"wbsearchentities"}, "language": {"zh"}, "uselang": {"zh-cn"}, "type": {"item"}, "limit": {"8"}, "search": {term}})
	out := []Candidate{}
	for _, entry := range data.Search {
		name := plain(entry.Label, 120)
		if itemID.MatchString(entry.ID) && name != "" {
			out = append(out, Candidate{entry.ID, name, plain(entry.Description, 300)})
		}
		if len(out) == 8 {
			break
		}
	}
	if !s.finish(ctx, out) || err != nil || data.Search == nil {
		return nil, unavailable
	}
	return out, nil
}
func (s *Session) Details(id string) (Details, error) {
	if !itemID.MatchString(id) {
		return Details{}, unavailable
	}
	ctx, c, err := s.begin(id)
	if err != nil {
		return Details{}, err
	}
	d, err := s.resolve(ctx, c)
	if !s.finish(ctx, nil) || err != nil {
		return Details{}, unavailable
	}
	return d, nil
}
func (s *Session) resolve(ctx context.Context, c Candidate) (Details, error) {
	d := Details{Candidate: c, Tags: []string{}}
	data, err := s.get(ctx, url.Values{"action": {"wbgetentities"}, "ids": {c.ID}, "props": {"claims"}})
	e, ok := data.Entities[c.ID]
	if err != nil || !ok || e.Claims == nil {
		return d, unavailable
	}
	for _, v := range e.values("P1476") {
		if t := plain(v.Text, 240); t != "" {
			d.Original = t
			break
		}
	}
	if d.Original == d.Title {
		d.Original = ""
	}
	for _, v := range e.values("P577") {
		if v.Precision >= 9 && yearDate.MatchString(v.Time) {
			if year := v.Time[1:5]; year > "0000" && (d.Year == "" || year < d.Year) {
				d.Year = year
			}
		}
	}
	for _, v := range e.values("P31") {
		switch v.ID {
		case "Q11424", "Q24869", "Q506240", "Q24862":
			if d.Kind == "" {
				d.Kind = "电影"
			}
		case "Q5398426", "Q1259759":
			if d.Kind == "" {
				d.Kind = "剧集"
			}
		case "Q20650540", "Q1107", "Q63952888", "Q202866", "Q117467246", "Q117467240", "Q581714":
			d.Kind = "动漫"
		case "Q93204":
			d.Kind = "纪录片"
		case "Q571", "Q7725634", "Q8261", "Q47461344", "Q3331189":
			d.Kind = "书籍"
		case "Q7889":
			d.Kind = "游戏"
		}
	}
	ids := []string{}
	collect := func(key string, n int) {
		for _, v := range e.values(key) {
			if itemID.MatchString(v.ID) && !slices.Contains(ids, v.ID) {
				ids = append(ids, v.ID)
				n--
				if n == 0 {
					break
				}
			}
		}
	}
	for _, key := range []string{"P57", "P50", "P178", "P170"} {
		collect(key, 3)
		if len(ids) > 0 {
			break
		}
	}
	split := len(ids)
	collect("P136", 5)
	if len(ids) == 0 {
		return d, nil
	}
	names, err := s.get(ctx, url.Values{"action": {"wbgetentities"}, "ids": {strings.Join(ids, "|")}, "props": {"labels"}, "languages": {"zh-cn|zh-hans|zh|en"}})
	if err != nil {
		return d, err
	}
	var people []string
	for i, id := range ids {
		for _, lang := range []string{"zh-cn", "zh-hans", "zh", "en"} {
			name := plain(names.Entities[id].Labels[lang].Value, 120)
			if name != "" {
				if i < split {
					if !slices.Contains(people, name) {
						people = append(people, name)
					}
				} else {
					if !slices.Contains(d.Tags, name) {
						d.Tags = append(d.Tags, name)
					}
				}
				break
			}
		}
	}
	d.Creator = strings.Join(people, "、")
	return d, nil
}
