package store

import (
	"bytes"
	"context"
	"image"
	"image/color"
	"image/jpeg"
	"net/http"
	"net/http/httptest"
	"os"
	"testing"

	"github.com/ShinysArc/photography-portfolio/server/internal/config"
)

// The top left corner of a 3x2 photo, followed through each orientation.
func TestUpright(t *testing.T) {
	want := map[int][4]int{ // width, height, x, y
		1: {3, 2, 0, 0}, 2: {3, 2, 2, 0}, 3: {3, 2, 2, 1}, 4: {3, 2, 0, 1},
		5: {2, 3, 0, 0}, 6: {2, 3, 1, 0}, 7: {2, 3, 1, 2}, 8: {2, 3, 0, 2},
	}
	mark := color.RGBA{R: 255, A: 255}
	for o, w := range want {
		img := image.NewRGBA(image.Rect(0, 0, 3, 2))
		img.SetRGBA(0, 0, mark)
		got := upright(img, o)
		if got.Bounds().Dx() != w[0] || got.Bounds().Dy() != w[1] || got.RGBAAt(w[2], w[3]) != mark {
			t.Errorf("orientation %d: size %v, corner not at (%d, %d)", o, got.Bounds().Size(), w[2], w[3])
		}
	}
}

func TestDownloadFallsBackToOriginal(t *testing.T) {
	mux := http.NewServeMux()
	mux.HandleFunc("GET /api/assets/a/thumbnail", http.NotFound)
	mux.HandleFunc("GET /api/assets/a", func(w http.ResponseWriter, _ *http.Request) {
		_, _ = w.Write([]byte(`{"id":"a","exifInfo":{"orientation":"6"}}`))
	})
	mux.HandleFunc("GET /api/assets/a/original", func(w http.ResponseWriter, r *http.Request) {
		if r.Header.Get("x-api-key") != "key" {
			http.Error(w, "no key", http.StatusUnauthorized)
			return
		}
		var b bytes.Buffer
		_ = jpeg.Encode(&b, image.NewRGBA(image.Rect(0, 0, 3000, 2000)), nil)
		_, _ = w.Write(b.Bytes())
	})
	srv := httptest.NewServer(mux)
	defer srv.Close()
	cfg := config.Config{ImmichURL: srv.URL, ImmichAPIKey: "key", DataDir: t.TempDir()}
	if err := EnsureDirs(cfg); err != nil {
		t.Fatal(err)
	}

	path, _, err := DownloadAndCache(context.Background(), cfg, "a")
	if err != nil {
		t.Fatal(err)
	}
	f, err := os.Open(path)
	if err != nil {
		t.Fatal(err)
	}
	defer func() { _ = f.Close() }()
	got, _, err := image.DecodeConfig(f)
	if err != nil {
		t.Fatal(err)
	}
	if got.Width != 960 || got.Height != 1440 {
		t.Errorf("size %dx%d, want 960x1440", got.Width, got.Height)
	}
}
