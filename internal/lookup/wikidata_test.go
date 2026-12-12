package lookup

import (
	"io"
	"net/http"
	"strings"
	"testing"
)

type mock func(*http.Request) (*http.Response, error)

func (m mock) RoundTrip(r *http.Request) (*http.Response, error) { return m(r) }
func reply(body string) (*http.Response, error) {
	return &http.Response{StatusCode: 200, Body: io.NopCloser(strings.NewReader(body))}, nil
}

const sample = `{"search":[{"id":"Q1","label":"样片","description":"测试电影"},{"id":"https://example.com","label":"无效"}]}`

func TestManualOnly(t *testing.T) {
	calls := 0
	s := Session{transport: mock(func(r *http.Request) (*http.Response, error) {
		calls++
		if r.URL.Scheme != "https" || r.URL.Host != "www.wikidata.org" || r.URL.Path != "/w/api.php" || r.Method != "GET" || r.Body != nil || r.Header.Get("Cookie") != "" {
			t.Fatal("unexpected request")
		}
		q := r.URL.Query()
		switch calls {
		case 1:
			if q.Get("search") != "样片 & a=1" || len(q) != 7 {
				t.Fatal(q)
			}
			return reply(sample)
		case 2:
			if q.Get("ids") != "Q1" || q.Get("search") != "" {
				t.Fatal(q)
			}
			return reply(`{"entities":{"Q1":{"claims":{
 "P31":[{"mainsnak":{"datavalue":{"value":{"id":"Q11424"}}}}],
 "P57":[{"mainsnak":{"datavalue":{"value":{"id":"Q2"}}}},{"mainsnak":{"datavalue":{"value":{"id":"Q2"}}}}],
 "P136":[{"mainsnak":{"datavalue":{"value":{"id":"Q3"}}}}],
 "P577":[{"mainsnak":{"datavalue":{"value":{"time":"+2014-12-12","precision":11}}}},{"rank":"deprecated","mainsnak":{"datavalue":{"value":{"time":"+1999-01-01","precision":11}}}}],
 "P1476":[{"mainsnak":{"datavalue":{"value":{"text":"Sample"}}}}]
 }}}}`)
		case 3:
			if q.Get("ids") != "Q2|Q3" {
				t.Fatal(q)
			}
			return reply(`{"entities":{"Q2":{"labels":{"zh-cn":{"value":"导演"}}},"Q3":{"labels":{"en":{"value":"Drama"}}}}}`)
		default:
			t.Fatal("unexpected call")
			return nil, unavailable
		}
	})}
	if _, err := s.Search("私密"); err == nil {
		t.Fatal("default on")
	}
	s.Enable(true)
	for _, q := range []string{" ", strings.Repeat("长", 101)} {
		if _, err := s.Search(q); err == nil {
			t.Fatal("invalid term")
		}
	}
	items, err := s.Search(" 样片 & a=1 ")
	if err != nil || len(items) != 1 {
		t.Fatal(items, err)
	}
	for _, id := range []string{"Q2", "https://example.com", "Q1|Q2"} {
		if _, err = s.Details(id); err == nil {
			t.Fatal("invalid item")
		}
	}
	d, err := s.Details("Q1")
	if err != nil || d.Creator != "导演" || d.Year != "2014" || d.Original != "Sample" || d.Kind != "电影" || len(d.Tags) != 1 || d.Tags[0] != "Drama" {
		t.Fatal(d, err)
	}
	s.Clear()
	if _, err = s.Details("Q1"); err == nil {
		t.Fatal("stale result")
	}
	s.Enable(false)
	if _, err = s.Search("私密"); err == nil || calls != 3 {
		t.Fatal(calls)
	}
}
func TestCancel(t *testing.T) {
	started := make(chan struct{})
	done := make(chan error)
	s := Session{transport: mock(func(r *http.Request) (*http.Response, error) {
		close(started)
		<-r.Context().Done()
		return nil, r.Context().Err()
	})}
	s.Enable(true)
	go func() { _, err := s.Search("样片"); done <- err }()
	<-started
	s.Enable(false)
	if <-done == nil {
		t.Fatal("uncancelled")
	}
}
func TestUntrustedResponses(t *testing.T) {
	for _, body := range []string{"<html>", `{"error":{}}`, strings.Repeat(" ", maxBytes) + sample} {
		s := Session{transport: mock(func(*http.Request) (*http.Response, error) { return reply(body) })}
		s.Enable(true)
		if _, err := s.Search("样片"); err != unavailable {
			t.Fatal("unexpected response")
		}
	}
	hits := 0
	s := Session{transport: mock(func(*http.Request) (*http.Response, error) {
		hits++
		if hits > 1 {
			t.Fatal("redirect followed")
		}
		return &http.Response{StatusCode: 302, Header: http.Header{"Location": {"https://example.org"}}, Body: http.NoBody}, nil
	})}
	s.Enable(true)
	if _, err := s.Search("样片"); err == nil {
		t.Fatal("redirect accepted")
	}
}
