package config

import (
	"os"
	"path/filepath"
	"testing"
)

func TestSecret(t *testing.T) {
	file := filepath.Join(t.TempDir(), "key")
	if err := os.WriteFile(file, []byte("from-file\n"), 0o600); err != nil {
		t.Fatal(err)
	}

	if got := secret("TEST_KEY"); got != "" {
		t.Errorf("unset: got %q, want empty", got)
	}
	t.Setenv("TEST_KEY_FILE", file)
	if got := secret("TEST_KEY"); got != "from-file" {
		t.Errorf("file: got %q, want the trimmed content", got)
	}
	t.Setenv("TEST_KEY", "from-env")
	if got := secret("TEST_KEY"); got != "from-env" {
		t.Errorf("both: got %q, want the variable to win", got)
	}
}
