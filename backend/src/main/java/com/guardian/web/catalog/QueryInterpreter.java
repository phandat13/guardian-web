package com.guardian.web.catalog;

import com.guardian.web.catalog.CatalogDtos.Interpreted;
import com.guardian.web.common.TextUtils;

import java.util.*;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * Hiểu câu tìm kiếm tiếng Việt tự nhiên, ví dụ:
 *   "kem chống nắng cho da dầu dưới 400k"  -> danh mục SUNSCREEN, da OILY, giá tối đa 400.000
 *   "sữa rửa mặt trị mụn 100k-250k"        -> CLEANSER, ACNE_PRONE, giá 100.000–250.000
 *   "cetaphil 125ml"                        -> không nhận ra bộ lọc nào, giữ nguyên làm từ khóa
 * Phần nào nhận ra được sẽ thành bộ lọc; phần còn lại là từ khóa tìm trong tên / thương hiệu.
 */
public final class QueryInterpreter {
    private QueryInterpreter() {}

    public record Interpretation(Set<String> skins, Set<String> concerns, Set<String> categories,
                                 Integer minPrice, Integer maxPrice, List<Interpreted> found, List<String> terms) {}

    private record Rule(String phrase, String type, String code) {}

    private static final List<Rule> RULES = new ArrayList<>();

    private static void add(String type, String code, String... phrases) {
        for (String p : phrases) RULES.add(new Rule(p, type, code));
    }

    static {
        // ---- danh mục
        add("category", "MAKEUP_REMOVER", "nuoc tay trang", "dau tay trang", "sap tay trang", "tay trang");
        add("category", "TONER", "toner", "nuoc hoa hong");
        add("category", "MASK", "mat na");
        add("category", "LIP", "son moi", "son");
        add("category", "FACE_MAKEUP", "kem nen", "ma hong", "phan phu");
        add("category", "EYE_MAKEUP", "mascara", "phan mat");
        add("category", "SHAMPOO", "dau goi");
        add("category", "HAIR_TREATMENT", "kem u toc", "dau xa", "duong toc");
        add("category", "SUPPLEMENT", "thuc pham bo sung", "thuc pham chuc nang", "collagen uong");
        add("category", "CLEANSER", "sua rua mat", "rua mat", "srm", "cleanser", "gel rua mat");
        add("category", "SUNSCREEN", "kem chong nang", "chong nang", "kcn", "sunscreen", "spf");
        add("category", "MOISTURIZER", "kem duong am", "kem duong", "duong am", "moisturizer", "kem am");
        add("category", "SERUM", "serum", "tinh chat", "essence", "ampoule");
        add("category", "BODY", "duong the", "sua tam", "co the", "body");
        // ---- vấn đề da
        add("concern", "IRRITATION", "de kich ung", "kich ung", "do rat", "man do", "phuc hoi", "lam diu");
        add("concern", "TIGHT_DRY", "kho cang", "thieu am", "cap am", "bong troc", "mat nuoc");
        add("concern", "EXCESS_OIL", "dau thua", "kiem dau", "kiem soat dau", "bong dau", "nhon");
        add("concern", "POST_ACNE_MARK", "tham mun", "mo tham", "tham sau mun", "tham");
        add("concern", "UNEVEN_TONE", "khong deu mau", "deu mau", "sang da", "lam sang", "duong trang", "xin mau");
        add("concern", "LARGE_PORES", "lo chan long to", "lo chan long");
        add("concern", "AGING", "chong lao hoa", "lao hoa", "nep nhan");
        add("concern", "ACNE_PRONE", "tri mun", "giam mun", "ngua mun", "mun an", "mun dau den", "mun", "acne");
        add("concern", "ROUGH_TEXTURE", "be mat san", "san sui", "da san", "tay da chet", "tay te bao chet");
        // ---- loại da
        add("skin", "SENSITIVE", "da nhay cam", "nhay cam");
        add("skin", "COMBINATION", "da hon hop", "hon hop");
        add("skin", "OILY", "da dau", "da nhon");
        add("skin", "DRY", "da kho");
        add("skin", "NORMAL", "da thuong");
        // Cụm dài khớp trước: "tham mun" trước "mun", "kem chong nang" trước "chong nang"
        RULES.sort(Comparator.comparingInt((Rule r) -> r.phrase().length()).reversed());
    }

    private static final String NUM = "(\\d+(?:[.,]\\d+)?)(?!\\d|\\s*ml)";
    private static final String UNIT = "\\s*(k|nghin|ngan|trieu|tr|dong|d)?";
    private static final Pattern RANGE = Pattern.compile("(?:tu\\s*)?" + NUM + UNIT + "\\s*(?:-|den|toi|~)\\s*" + NUM + UNIT);
    private static final Pattern MAX = Pattern.compile("(?:duoi|<=?|toi da|khong qua|max|re hon|chi)\\s*" + NUM + UNIT);
    private static final Pattern MIN = Pattern.compile("(?:tren|>=?|tu|it nhat|min)\\s*" + NUM + UNIT);

    private static final Set<String> STOP = Set.of("cho", "da", "loai", "san", "pham", "sp", "mua", "can", "toi", "minh",
            "em", "va", "hoac", "co", "nao", "tot", "nhat", "gia", "re", "phu", "hop", "voi", "dung", "hay", "bi", "de",
            "la", "nen", "the", "nhung", "gi", "muon", "tim", "giup", "khoang", "tam", "ban", "a", "o", "nhe", "duoc");

    public static Interpretation none(String q) {
        return new Interpretation(Set.of(), Set.of(), Set.of(), null, null, List.of(), TextUtils.terms(q));
    }

    public static Interpretation interpret(String q, Map<String, String> skinNames, Map<String, String> concernNames,
                                           Map<String, String> categoryNames) {
        String text = " " + TextUtils.fold(q).replaceAll("[,;!?/()\"]", " ").replaceAll("\\s+", " ") + " ";
        Set<String> skins = new LinkedHashSet<>(), concerns = new LinkedHashSet<>(), categories = new LinkedHashSet<>();
        List<Interpreted> found = new ArrayList<>();
        Integer min = null, max = null;

        // 1. Giá
        Matcher m = RANGE.matcher(text);
        if (m.find()) {
            Integer a = amount(m.group(1), m.group(2) != null ? m.group(2) : m.group(4));
            Integer b = amount(m.group(3), m.group(4));
            if (a != null && b != null && a < b) {
                min = a; max = b;
                text = text.substring(0, m.start()) + " " + text.substring(m.end());
            }
        }
        if (max == null) {
            m = MAX.matcher(text);
            if (m.find() && (max = amount(m.group(1), m.group(2))) != null)
                text = text.substring(0, m.start()) + " " + text.substring(m.end());
        }
        if (min == null) {
            m = MIN.matcher(text);
            if (m.find() && (min = amount(m.group(1), m.group(2))) != null)
                text = text.substring(0, m.start()) + " " + text.substring(m.end());
        }
        if (min != null) found.add(new Interpreted("minPrice", String.valueOf(min), "Từ " + TextUtils.money(min)));
        if (max != null) found.add(new Interpreted("maxPrice", String.valueOf(max), "Tối đa " + TextUtils.money(max)));

        // 2. Cụm từ -> danh mục / vấn đề da / loại da
        for (Rule r : RULES) {
            String needle = " " + r.phrase() + " ";
            int idx = text.indexOf(needle);
            if (idx < 0) continue;
            text = text.substring(0, idx) + " " + text.substring(idx + needle.length() - 1);
            switch (r.type()) {
                case "skin" -> { if (skins.add(r.code())) found.add(new Interpreted("skin", r.code(), "Da " + lower(skinNames.get(r.code())))); }
                case "concern" -> { if (concerns.add(r.code())) found.add(new Interpreted("concern", r.code(), concernNames.get(r.code()))); }
                default -> { if (categories.add(r.code())) found.add(new Interpreted("category", r.code(), categoryNames.get(r.code()))); }
            }
        }

        // 3. Phần còn lại là từ khóa (bỏ từ đệm)
        List<String> terms = Arrays.stream(text.trim().split("\\s+"))
                .filter(t -> !t.isBlank() && !STOP.contains(t))
                .toList();
        return new Interpretation(skins, concerns, categories, min, max, found, terms);
    }

    /** "300" + "k" -> 300000 · "1.5" + "tr" -> 1500000 · "250000" -> 250000 · "300" (không đơn vị) -> 300000 */
    private static Integer amount(String num, String unit) {
        try {
            double n = Double.parseDouble(num.replace(',', '.'));
            if (unit != null && unit.startsWith("tr")) n *= 1_000_000;
            else if (unit != null && (unit.equals("k") || unit.startsWith("ng"))) n *= 1000;
            else if (unit == null && n < 10_000) n *= 1000; // "duoi 300" hiểu là 300k
            return n >= 1000 && n <= 100_000_000 ? (int) Math.round(n) : null;
        } catch (NumberFormatException e) {
            return null;
        }
    }

    private static String lower(String s) { return s == null ? "" : s.toLowerCase(Locale.ROOT); }
}
