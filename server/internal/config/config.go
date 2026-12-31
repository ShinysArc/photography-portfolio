package config

import (
	"fmt"
	"os"
	"strconv"
	"strings"
)

type Config struct {
	Host        string // empty listens on every interface
	Port        string
	DataDir     string
	AllowOrigin string

	ImmichURL     string
	ImmichAPIKey  string
	ImmichAlbumID string

	AdminToken string

	SMTPHost    string
	SMTPPort    int
	SMTPUser    string
	SMTPPass    string
	ContactFrom string
	ContactTo   string
}

func getenv(k, def string) string {
	if v := os.Getenv(k); v != "" {
		return v
	}
	return def
}

// secret reads k, or the file named by k_FILE, so that secrets can stay out of the environment.
func secret(k string) string {
	if v := os.Getenv(k); v != "" {
		return v
	}
	path := os.Getenv(k + "_FILE")
	if path == "" {
		return ""
	}
	b, err := os.ReadFile(path)
	if err != nil {
		fmt.Fprintf(os.Stderr, "%s_FILE: %v\n", k, err)
		os.Exit(1)
	}
	return strings.TrimSpace(string(b))
}

func mustenv(k string) string {
	v := secret(k)
	if v == "" {
		fmt.Fprintf(os.Stderr, "missing required env: %s\n", k)
		os.Exit(1)
	}
	return v
}

func Load() Config {
	p := getenv("PORT", "8080")
	sp, _ := strconv.Atoi(getenv("SMTP_PORT", "587"))

	return Config{
		Host:        os.Getenv("LISTEN_HOST"),
		Port:        p,
		DataDir:     getenv("DATA_DIR", "data"),
		AllowOrigin: getenv("ALLOW_ORIGIN", "*"),

		ImmichURL:     mustenv("IMMICH_URL"),
		ImmichAPIKey:  mustenv("IMMICH_API_KEY"),
		ImmichAlbumID: mustenv("IMMICH_ALBUM_ID"),

		AdminToken: mustenv("ADMIN_TOKEN"),

		SMTPHost:    getenv("SMTP_HOST", ""),
		SMTPPort:    sp,
		SMTPUser:    getenv("SMTP_USER", ""),
		SMTPPass:    secret("SMTP_PASS"),
		ContactFrom: getenv("CONTACT_FROM", ""),
		ContactTo:   getenv("CONTACT_TO", ""),
	}
}
