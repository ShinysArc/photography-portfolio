package store

import (
	"bytes"
	"context"
	"errors"
	"image"
	"image/jpeg"
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"testing"

	"github.com/ShinysArc/photography-portfolio/server/internal/config"
)

func segment(marker byte, data string) []byte {
	n := len(data) + 2
	return append([]byte{0xFF, marker, byte(n >> 8), byte(n)}, data...)
}

// A photo as a camera writes it: orientation 6, a profile, and things to remove.
func cameraJPEG(t *testing.T) (file, plain []byte) {
	t.Helper()
	img := image.NewRGBA(image.Rect(0, 0, 300, 200))
	for i := range img.Pix {
		img.Pix[i] = byte(i * i >> 5)
	}
	var b bytes.Buffer
	if err := jpeg.Encode(&b, img, nil); err != nil {
		t.Fatal(err)
	}
	plain = b.Bytes()
	file = append(file, plain[:2]...)
	exif := "Exif\x00\x00II*\x00\x08\x00\x00\x00\x02\x00" +
		"\x0F\x01\x02\x00\x04\x00\x00\x00GPS\x00" +
		"\x12\x01\x03\x00\x01\x00\x00\x00\x06\x00\x00\x00" + "\x00\x00\x00\x00"
	file = append(file, segment(0xE1, exif)...)
	file = append(file, segment(0xE1, "http://ns.adobe.com/xap/1.0/\x00GPS")...)
	file = append(file, segment(0xE2, "ICC_PROFILE\x00profile")...)
	file = append(file, segment(0xED, "GPS")...)
	file = append(file, segment(0xFE, "GPS")...)
	file = append(file, plain[2:]...)
	return append(file, "GPS trailing"...), plain
}

func TestCleanJPEG(t *testing.T) {
	file, plain := cameraJPEG(t)
	got, err := cleanJPEG(file)
	if err != nil {
		t.Fatal(err)
	}
	if bytes.Contains(got, []byte("GPS")) {
		t.Error("metadata left in")
	}
	if !bytes.Contains(got, []byte("ICC_PROFILE\x00profile")) {
		t.Error("colour profile lost")
	}
	if !bytes.HasSuffix(got, plain[2:]) {
		t.Error("the picture itself changed")
	}
	if _, err := jpeg.Decode(bytes.NewReader(got)); err != nil {
		t.Error(err)
	}
	at := bytes.Index(got, []byte("Exif\x00\x00"))
	if at < 0 || exifOrientation(got[at+6:]) != 6 {
		t.Error("orientation lost")
	}
	if again, err := cleanJPEG(got); err != nil || !bytes.Equal(again, got) {
		t.Error("cleaning twice should change nothing more", err)
	}
}

func TestCleanJPEGRefusesBrokenFiles(t *testing.T) {
	file, _ := cameraJPEG(t)
	file = file[:len(file)-len("GPS trailing")]
	for n := range len(file) {
		if _, err := cleanJPEG(file[:n]); err == nil {
			t.Fatalf("accepted a file cut at byte %d", n)
		}
	}
	if _, err := cleanJPEG([]byte("RIFF....WEBP")); err == nil {
		t.Error("accepted another format")
	}
}

func TestFull(t *testing.T) {
	file, _ := cameraJPEG(t)
	asked := 0
	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		asked++
		// Immich sends to the original file those that browsers can show.
		if r.URL.Path == "/api/assets/a/thumbnail" && r.URL.Query().Get("size") == "fullsize" {
			http.Redirect(w, r, "/api/assets/a/original", http.StatusFound)
			return
		}
		if r.URL.Path != "/api/assets/a/original" || r.Header.Get("x-api-key") != "key" {
			http.NotFound(w, r)
			return
		}
		_, _ = w.Write(file)
	}))
	defer srv.Close()
	cfg := config.Config{ImmichURL: srv.URL, ImmichAPIKey: "key", DataDir: t.TempDir()}
	ctx := context.Background()

	if _, err := Full(ctx, cfg, "a"); !errors.Is(err, ErrNotInAlbum) || asked != 0 {
		t.Fatalf("a photo outside the album: err %v, %d requests", err, asked)
	}

	if err := EnsureDirs(cfg); err != nil {
		t.Fatal(err)
	}
	if err := os.WriteFile(filepath.Join(dirFor(cfg), "a.jpg"), nil, 0o644); err != nil {
		t.Fatal(err)
	}
	for range 2 {
		path, err := Full(ctx, cfg, "a")
		if err != nil {
			t.Fatal(err)
		}
		if b, _ := os.ReadFile(path); len(b) == 0 || bytes.Contains(b, []byte("GPS")) {
			t.Error("the file kept is empty or still has metadata")
		}
	}
	if asked != 2 { // the redirect and the file, once
		t.Errorf("%d requests to Immich, want 2", asked)
	}

	if err := Prune(cfg, nil); err != nil {
		t.Fatal(err)
	}
	if left, _ := os.ReadDir(fullDir(cfg)); len(left) != 0 {
		t.Error("the full photo outlived its place in the album")
	}
}
