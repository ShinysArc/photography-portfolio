package store

import (
	"context"
	"errors"
	"fmt"
	"io"
	"net/http"
	"os"
	"path/filepath"

	"github.com/ShinysArc/photography-portfolio/server/internal/config"
	"github.com/ShinysArc/photography-portfolio/server/internal/immich"
)

// ErrNotInAlbum means the photo isn't one the website shows.
var ErrNotInAlbum = errors.New("not in the album")

const maxFullSize = 200 << 20 // bytes

func fullDir(cfg config.Config) string {
	return filepath.Join(cfg.DataDir, "full")
}

// Whole files are held in memory while they are cleaned, so only a few at a time.
var fullDownloads = make(chan struct{}, 3)

// Full returns the path of a photo in full resolution, without its metadata. It is copied from Immich
// the first time it is asked for: most of the album may never be, and these files are large.
func Full(ctx context.Context, cfg config.Config, id string) (string, error) {
	// Previews are only kept for photos of the album. The rest of the library stays private.
	if _, _, ok := FindCached(cfg, id); !ok {
		return "", ErrNotInAlbum
	}
	path := filepath.Join(fullDir(cfg), id+".jpg")
	if _, err := os.Stat(path); err == nil {
		return path, nil
	}

	select {
	case fullDownloads <- struct{}{}:
		defer func() { <-fullDownloads }()
	case <-ctx.Done():
		return "", ctx.Err()
	}
	if _, err := os.Stat(path); err == nil { // copied while waiting
		return path, nil
	}

	req, err := http.NewRequestWithContext(ctx, http.MethodGet, immich.FullSizeURL(cfg, id), nil)
	if err != nil {
		return "", err
	}
	req.Header.Set("x-api-key", cfg.ImmichAPIKey)
	res, err := http.DefaultClient.Do(req)
	if err != nil {
		return "", err
	}
	defer func() { _ = res.Body.Close() }()
	if res.StatusCode != http.StatusOK {
		b, _ := io.ReadAll(io.LimitReader(res.Body, 300))
		return "", fmt.Errorf("%s %s", res.Status, b)
	}
	b, err := io.ReadAll(io.LimitReader(res.Body, maxFullSize+1))
	if err != nil {
		return "", err
	}
	if len(b) > maxFullSize {
		return "", errors.New("file too large")
	}
	clean, err := cleanJPEG(b)
	if err != nil {
		return "", err
	}
	return path, writeWhole(path, clean)
}

// writeWhole makes the file appear all at once, so nobody reads half of it.
func writeWhole(path string, b []byte) error {
	if err := os.MkdirAll(filepath.Dir(path), 0o755); err != nil {
		return err
	}
	tmp, err := os.CreateTemp(filepath.Dir(path), filepath.Base(path)+".*.tmp")
	if err != nil {
		return err
	}
	_, err = tmp.Write(b)
	if closeErr := tmp.Close(); err == nil {
		err = closeErr
	}
	if err == nil {
		err = os.Rename(tmp.Name(), path)
	}
	if err != nil {
		_ = os.Remove(tmp.Name())
	}
	return err
}
