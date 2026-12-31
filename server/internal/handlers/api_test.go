package handlers

import (
	"net/http"
	"net/http/httptest"
	"strconv"
	"strings"
	"testing"
	"time"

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
		"normal":          {`{` + fields + `,"hp":"","startedAt":` + ms(-time.Minute) + `}`, 500},
		"hidden field":    {`{` + fields + `,"hp":"x","startedAt":` + ms(-time.Minute) + `}`, 200},
		"filled too fast": {`{` + fields + `,"hp":"","startedAt":` + ms(-time.Second) + `}`, 200},
	} {
		w := httptest.NewRecorder()
		mux.ServeHTTP(w, httptest.NewRequest("POST", "/api/contact", strings.NewReader(tc.body)))
		if w.Code != tc.want {
			t.Errorf("%s: got %d, want %d", name, w.Code, tc.want)
		}
	}
}

func ms(ago time.Duration) string {
	return strconv.FormatInt(time.Now().Add(ago).UnixMilli(), 10)
}
