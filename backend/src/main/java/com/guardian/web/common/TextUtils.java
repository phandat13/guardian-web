package com.guardian.web.common;

import java.text.Normalizer;
import java.util.Arrays;
import java.util.List;
import java.util.Locale;

public final class TextUtils {
    private TextUtils() {}

    /** "Sữa Rửa Mặt 125 ml" -> "sua rua mat 125ml" (bỏ dấu, chữ thường, gộp số + ml). */
    public static String fold(String s) {
        if (s == null) return "";
        String n = Normalizer.normalize(s.toLowerCase(Locale.ROOT), Normalizer.Form.NFD)
                .replaceAll("\\p{M}", "")
                .replace('đ', 'd');
        n = n.replaceAll("(\\d+)\\s*ml", "$1ml");
        return n.replaceAll("\\s+", " ").trim();
    }

    public static List<String> terms(String q) {
        String f = fold(q);
        if (f.isBlank()) return List.of();
        return Arrays.stream(f.split(" ")).filter(t -> !t.isBlank()).toList();
    }

    public static String money(int vnd) {
        return String.format(Locale.US, "%,d", vnd).replace(',', '.') + "đ";
    }
}
