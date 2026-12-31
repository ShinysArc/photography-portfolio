package store

import (
	"bytes"
	"encoding/binary"
	"errors"
)

var errNotJPEG = errors.New("not a readable JPEG")

// cleanJPEG removes what a photo says about itself, such as where it was taken, and leaves the picture
// untouched. Only what is needed to show it right is kept: its colour profile and its orientation.
func cleanJPEG(b []byte) ([]byte, error) {
	if len(b) < 4 || b[0] != 0xFF || b[1] != 0xD8 {
		return nil, errNotJPEG
	}
	var kept bytes.Buffer
	kept.Grow(len(b))
	orientation := 1
	scanned := false

	for i := 2; ; {
		if i+1 >= len(b) || b[i] != 0xFF {
			return nil, errNotJPEG
		}
		marker := b[i+1]
		if marker == 0xFF { // padding
			i++
			continue
		}
		if marker == 0xD9 { // end of the picture; phones may add another one after it
			break
		}
		if i+4 > len(b) {
			return nil, errNotJPEG
		}
		end := i + 2 + int(binary.BigEndian.Uint16(b[i+2:]))
		if end < i+4 || end > len(b) {
			return nil, errNotJPEG
		}
		data := b[i+4 : end]
		switch {
		case marker == 0xE1 && bytes.HasPrefix(data, []byte("Exif\x00\x00")):
			if n := exifOrientation(data[6:]); n != 0 {
				orientation = n
			}
		case marker == 0xE2 && bytes.HasPrefix(data, []byte("ICC_PROFILE\x00")),
			marker == 0xE0 && bytes.HasPrefix(data, []byte("JFIF\x00")),
			marker == 0xEE && bytes.HasPrefix(data, []byte("Adobe")): // how its colours are stored
			kept.Write(b[i:end])
		case marker >= 0xE0 && marker <= 0xEF, marker == 0xFE: // other metadata, comments
		default:
			kept.Write(b[i:end])
		}
		i = end

		if marker == 0xDA { // the picture itself, up to the next real marker
			scanned = true
			for i+1 < len(b) && (b[i] != 0xFF || b[i+1] == 0 || (b[i+1] >= 0xD0 && b[i+1] <= 0xD7)) {
				i++
			}
			kept.Write(b[end:i])
		}
	}
	if !scanned {
		return nil, errNotJPEG
	}

	out := make([]byte, 0, kept.Len()+64)
	out = append(out, 0xFF, 0xD8)
	if orientation != 1 {
		out = append(out, 0xFF, 0xE1, 0, 34)
		out = append(out, "Exif\x00\x00MM\x00\x2A\x00\x00\x00\x08\x00\x01\x01\x12\x00\x03\x00\x00\x00\x01\x00"...)
		out = append(out, byte(orientation), 0, 0, 0, 0, 0, 0)
	}
	out = append(out, kept.Bytes()...)
	return append(out, 0xFF, 0xD9), nil
}

// exifOrientation reads the orientation (1 to 8) from EXIF data, 0 when there is none.
func exifOrientation(b []byte) int {
	if len(b) < 8 {
		return 0
	}
	var order binary.ByteOrder = binary.BigEndian
	if b[0] == 'I' {
		order = binary.LittleEndian
	}
	at := int64(order.Uint32(b[4:]))
	if at+2 > int64(len(b)) {
		return 0
	}
	entries := b[at+2:]
	for range order.Uint16(b[at:]) {
		if len(entries) < 12 {
			return 0
		}
		if order.Uint16(entries) == 0x0112 {
			if n := int(order.Uint16(entries[8:])); n >= 1 && n <= 8 {
				return n
			}
			return 0
		}
		entries = entries[12:]
	}
	return 0
}
