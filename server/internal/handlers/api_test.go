package handlers

import (
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"

	"github.com/ShinysArc/photography-portfolio/server/internal/config"
	"github.com/ShinysArc/photography-portfolio/server/internal/mail"
)

// An empty mailer refuses to send, so a 500 means the message got as far as being emailed.
func TestContactSpamIsNotSent(t *testing.T) {
	mux := http.NewServeMux()
	RegisterAll(mux, config.Config{}, &mail.Mailer{})

	const fields = `"name":"A","email":"a@example.com","message":"Hi"`
	for name, tc := range map[string]struct {
		body string
		want int
	}{
		"normal":          {`{` + fields + `,"hp":"","elapsed":60000}`, 500},
		"hidden field":    {`{` + fields + `,"hp":"x","elapsed":60000}`, 200},
		"filled too fast": {`{` + fields + `,"hp":"","elapsed":1000}`, 200},
	} {
		w := httptest.NewRecorder()
		mux.ServeHTTP(w, httptest.NewRequest("POST", "/api/contact", strings.NewReader(tc.body)))
		if w.Code != tc.want {
			t.Errorf("%s: got %d, want %d", name, w.Code, tc.want)
		}
	}
}
