package immich

import (
	"context"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"reflect"
	"testing"

	"github.com/ShinysArc/photography-portfolio/server/internal/config"
)

// serve fakes Immich: album is the album response, pages the successive search results.
func serve(t *testing.T, album string, pages ...string) config.Config {
	t.Helper()
	mux := http.NewServeMux()
	mux.HandleFunc("GET /api/albums/album", func(w http.ResponseWriter, _ *http.Request) {
		_, _ = w.Write([]byte(album))
	})
	mux.HandleFunc("POST /api/search/metadata", func(w http.ResponseWriter, r *http.Request) {
		var q struct {
			AlbumIDs []string `json:"albumIds"`
			Order    string   `json:"order"`
			Page     int      `json:"page"`
		}
		if err := json.NewDecoder(r.Body).Decode(&q); err != nil {
			t.Error(err)
		}
		if len(q.AlbumIDs) != 1 || q.AlbumIDs[0] != "album" || q.Order != "asc" || q.Page < 1 || q.Page > len(pages) {
			t.Errorf("unexpected search: %+v", q)
			http.Error(w, "bad search", http.StatusBadRequest)
			return
		}
		_, _ = w.Write([]byte(pages[q.Page-1]))
	})
	srv := httptest.NewServer(mux)
	t.Cleanup(srv.Close)
	return config.Config{ImmichURL: srv.URL, ImmichAlbumID: "album"}
}

func TestAlbumAssets(t *testing.T) {
	tests := map[string]struct {
		album   string
		pages   []string
		want    []string
		wantErr bool
	}{
		"listed in the album (Immich 2)": {
			album: `{"id":"album","assetCount":2,"assets":[{"id":"a"},{"id":"b"}]}`,
			want:  []string{"a", "b"},
		},
		"found by search (Immich 3)": {
			album: `{"id":"album","assetCount":3,"order":"asc"}`,
			pages: []string{
				`{"assets":{"items":[{"id":"a"},{"id":"b"}],"nextPage":"2"}}`,
				`{"assets":{"items":[{"id":"c"}],"nextPage":null}}`,
			},
			want: []string{"a", "b", "c"},
		},
		"empty album": {
			album: `{"id":"album","assetCount":0,"order":"asc"}`,
			pages: []string{`{"assets":{"items":[],"nextPage":null}}`},
			want:  []string{},
		},
		"assets missing from the answer": {
			album:   `{"id":"album","assetCount":3,"order":"asc"}`,
			pages:   []string{`{"assets":{"items":[],"nextPage":null}}`},
			wantErr: true,
		},
	}
	for name, tt := range tests {
		t.Run(name, func(t *testing.T) {
			_, ids, err := GetAlbumMetaAndIDs(context.Background(), serve(t, tt.album, tt.pages...))
			if (err != nil) != tt.wantErr {
				t.Fatalf("err = %v, wantErr %v", err, tt.wantErr)
			}
			if err == nil && !reflect.DeepEqual(ids, tt.want) {
				t.Errorf("ids = %v, want %v", ids, tt.want)
			}
		})
	}
}
