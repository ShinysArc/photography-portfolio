package handlers

import (
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"

	"github.com/ShinysArc/photography-portfolio/server/internal/config"
	"github.com/ShinysArc/photography-portfolio/server/internal/mail"
)

// An empty mailer refuses to send, so "send failed" means the message got as far as being emailed.
func TestContactSpamIsNotSent(t *testing.T) {
	mux := http.NewServeMux()
	RegisterAll(mux, config.Config{}, &mail.Mailer{})

	const fields = `"name":"A","email":"a@example.com","message":"Hi"`
	for name, tc := range map[string]struct {
		body string
		sent bool
	}{
		"normal":          {`{` + fields + `,"hp":"","elapsed":60000}`, true},
		"hidden field":    {`{` + fields + `,"hp":"x","elapsed":60000}`, false},
		"filled too fast": {`{` + fields + `,"hp":"","elapsed":1000}`, false},
	} {
		w := httptest.NewRecorder()
		mux.ServeHTTP(w, httptest.NewRequest("POST", "/api/contact", strings.NewReader(tc.body)))
		if sent := strings.Contains(w.Body.String(), "send failed"); sent != tc.sent {
			t.Errorf("%s: sent = %v, want %v", name, sent, tc.sent)
		}
	}
}
