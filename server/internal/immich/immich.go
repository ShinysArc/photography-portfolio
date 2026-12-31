package immich

import (
	"bytes"
	"context"
	"encoding/json"
	"fmt"
	"io"
	"net/http"
	"strconv"
	"strings"

	"github.com/ShinysArc/photography-portfolio/server/internal/config"
)

type Tag struct {
	ID    string  `json:"id"`
	Name  *string `json:"name,omitempty"`
	Value *string `json:"value,omitempty"`
}

type Exif struct {
	Make            *string  `json:"make,omitempty"`
	Model           *string  `json:"model,omitempty"`
	LensModel       *string  `json:"lensModel,omitempty"`
	FNumber         *float64 `json:"fNumber,omitempty"`
	ExposureTime    *string  `json:"exposureTime,omitempty"`
	ISO             *int     `json:"iso,omitempty"`
	FocalLength     *float64 `json:"focalLength,omitempty"`
	DateTimeOrig    *string  `json:"dateTimeOriginal,omitempty"`
	TimeZone        *string  `json:"timeZone,omitempty"`
	ExifImageWidth  *int     `json:"exifImageWidth,omitempty"`
	ExifImageHeight *int     `json:"exifImageHeight,omitempty"`
}

type Asset struct {
	ID               string  `json:"id"`
	OriginalFileName *string `json:"originalFileName,omitempty"`
	ExifInfo         *Exif   `json:"exifInfo,omitempty"`
	Tags             []Tag   `json:"tags,omitempty"`
}

type albumResp struct {
	ID         string          `json:"id"`
	AlbumName  string          `json:"albumName"`
	AssetCount int             `json:"assetCount"`
	Order      string          `json:"order"`
	Assets     json.RawMessage `json:"assets"`
}

type AlbumMeta struct {
	ID         string
	AlbumName  string
	AssetCount int
}

func getJSON[T any](ctx context.Context, cfg config.Config, url string, v *T) error {
	return doJSON(ctx, cfg, http.MethodGet, url, nil, v)
}

func doJSON[T any](ctx context.Context, cfg config.Config, method, url string, body any, v *T) error {
	var payload io.Reader
	if body != nil {
		b, err := json.Marshal(body)
		if err != nil {
			return err
		}
		payload = bytes.NewReader(b)
	}
	req, err := http.NewRequestWithContext(ctx, method, url, payload)
	if err != nil {
		return err
	}
	req.Header.Set("Accept", "application/json")
	if body != nil {
		req.Header.Set("Content-Type", "application/json")
	}
	req.Header.Set("x-api-key", cfg.ImmichAPIKey)
	res, err := http.DefaultClient.Do(req)
	if err != nil {
		return err
	}
	defer func() { _ = res.Body.Close() }()
	if res.StatusCode < 200 || res.StatusCode > 299 {
		b, _ := io.ReadAll(res.Body)
		return fmt.Errorf("immich %s -> %s: %s", url, res.Status, string(b))
	}
	return json.NewDecoder(res.Body).Decode(v)
}

func parseAssetIDs(raw json.RawMessage) ([]string, error) {
	var wrap struct {
		Items []struct {
			ID string `json:"id"`
		} `json:"items"`
	}
	if err := json.Unmarshal(raw, &wrap); err == nil && len(wrap.Items) > 0 {
		ids := make([]string, 0, len(wrap.Items))
		for _, it := range wrap.Items {
			if it.ID != "" {
				ids = append(ids, it.ID)
			}
		}
		if len(ids) > 0 {
			return ids, nil
		}
	}

	var arrObj []struct {
		ID string `json:"id"`
	}
	if err := json.Unmarshal(raw, &arrObj); err == nil && len(arrObj) > 0 {
		ids := make([]string, 0, len(arrObj))
		for _, it := range arrObj {
			if it.ID != "" {
				ids = append(ids, it.ID)
			}
		}
		if len(ids) > 0 {
			return ids, nil
		}
	}

	var arrStr []string
	if err := json.Unmarshal(raw, &arrStr); err == nil && len(arrStr) > 0 {
		return arrStr, nil
	}

	return []string{}, nil
}

// Get album meta + list of asset IDs
func GetAlbumMetaAndIDs(ctx context.Context, cfg config.Config) (AlbumMeta, []string, error) {
	var out albumResp
	url := fmt.Sprintf("%s/api/albums/%s?withoutAssets=false", cfg.ImmichURL, cfg.ImmichAlbumID)
	if err := getJSON(ctx, cfg, url, &out); err != nil {
		return AlbumMeta{}, nil, err
	}
	ids, err := parseAssetIDs(out.Assets)
	if err != nil {
		return AlbumMeta{}, nil, err
	}
	if len(ids) == 0 {
		// Immich 3 no longer lists an album's assets in the album itself.
		if ids, err = searchAlbumAssets(ctx, cfg, out.Order); err != nil {
			return AlbumMeta{}, nil, err
		}
	}
	if len(ids) == 0 && out.AssetCount > 0 {
		// Treating this as an empty album would delete every photo already downloaded.
		return AlbumMeta{}, nil, fmt.Errorf("album %s has %d assets but Immich listed none", out.ID, out.AssetCount)
	}
	meta := AlbumMeta{ID: out.ID, AlbumName: out.AlbumName, AssetCount: out.AssetCount}
	return meta, ids, nil
}

// searchAlbumAssets lists the album's asset IDs, page by page, in the album's own order.
func searchAlbumAssets(ctx context.Context, cfg config.Config, order string) ([]string, error) {
	if order == "" {
		order = "desc"
	}
	ids := []string{}
	for page := 1; ; {
		var out struct {
			Assets struct {
				Items []struct {
					ID string `json:"id"`
				} `json:"items"`
				NextPage *string `json:"nextPage"`
			} `json:"assets"`
		}
		query := map[string]any{
			"albumIds": []string{cfg.ImmichAlbumID},
			"order":    order,
			"page":     page,
			"size":     1000,
		}
		if err := doJSON(ctx, cfg, http.MethodPost, cfg.ImmichURL+"/api/search/metadata", query, &out); err != nil {
			return nil, err
		}
		for _, it := range out.Assets.Items {
			ids = append(ids, it.ID)
		}
		if out.Assets.NextPage == nil {
			return ids, nil
		}
		next, err := strconv.Atoi(*out.Assets.NextPage)
		if err != nil || next <= page {
			return nil, fmt.Errorf("immich search: unexpected next page %q", *out.Assets.NextPage)
		}
		page = next
	}
}

func GetAsset(ctx context.Context, cfg config.Config, id string) (Asset, error) {
	var out Asset
	url := fmt.Sprintf("%s/api/assets/%s", cfg.ImmichURL, id)
	return out, getJSON(ctx, cfg, url, &out)
}

// Orientation is the EXIF orientation of the original file, 1 when upright or unknown.
func Orientation(ctx context.Context, cfg config.Config, id string) (int, error) {
	var out struct {
		ExifInfo struct {
			Orientation string `json:"orientation"`
		} `json:"exifInfo"`
	}
	if err := getJSON(ctx, cfg, fmt.Sprintf("%s/api/assets/%s", cfg.ImmichURL, id), &out); err != nil {
		return 0, err
	}
	n, err := strconv.Atoi(out.ExifInfo.Orientation)
	if err != nil {
		return 1, nil
	}
	return n, nil
}

func OriginalURL(cfg config.Config, id string) string {
	return fmt.Sprintf("%s/api/assets/%s/original", cfg.ImmichURL, id)
}

// FullSizeURL leads to the original file, or for formats browsers can't show, such as RAW, to the
// full-size JPEG Immich made of it. Without one, Immich answers with the preview.
func FullSizeURL(cfg config.Config, id string) string {
	return fmt.Sprintf("%s/api/assets/%s/thumbnail?size=fullsize", cfg.ImmichURL, id)
}

func ImageURL(cfg config.Config, id, q string) string {
	switch strings.ToLower(q) {
	case "thumbnail":
		fallthrough
	case "preview":
		return fmt.Sprintf("%s/api/assets/%s/thumbnail?size=preview", cfg.ImmichURL, id)
	default:
		return fmt.Sprintf("%s/api/assets/%s/thumbnail?size=preview", cfg.ImmichURL, id)
	}
}
