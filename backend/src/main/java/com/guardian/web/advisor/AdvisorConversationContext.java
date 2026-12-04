package com.guardian.web.advisor;

import com.guardian.web.catalog.QueryInterpreter;
import com.guardian.web.common.TextUtils;

import java.util.*;
import java.util.regex.Pattern;

/** Deterministic Vietnamese search context. The model handles ambiguous or multi-product requests. */
public final class AdvisorConversationContext {
    private AdvisorConversationContext() {}
    private static final Pattern SHOP = Pattern.compile("\\b(goi y|tu van|de xuat|tim|mua|chon|nen dung|can|muon|loai nao|co loai|co san pham)\\b");
    private static final Pattern INFO = Pattern.compile("\\b(thanh phan|cach dung|huong dan|so sanh|gia bao nhieu|dung tich|cong dung|co tot|co hop|co dung chung|cua hang nao)\\b");
    private static final Pattern FOLLOW = Pattern.compile("\\b(loai khac|mon khac|san pham khac|tuong tu|re hon|gia thap hon|re nhat|dat hon|con hang|ton kho|hien co|dang co|co san|cua hang ay|cua hang do|cua hang dang chon|cua hang toi chon|cua hang hien tai|kiem tra cua hang|them|duoi|toi da|khong qua|tu|khoang|tam|thom|mui|cho nu|cho nam|ngan sach|giam gia|khuyen mai|sale|khong gioi han gia|bo gioi han gia|khong can cua hang|khong can kiem tra)\\b");
    private static final Pattern STOCK = Pattern.compile("\\b(con hang|ton kho|hien co|dang co|co san|con san|cua hang ay|cua hang do|cua hang dang chon|cua hang toi chon|cua hang hien tai|kiem tra cua hang)\\b");
    private static final Pattern SCENT = Pattern.compile("\\b(thom lau|luu huong|mui thom|huong thom|thom|mui nuoc hoa|huong nuoc hoa|mui hoa|huong hoa|mui nhe|mui diu|huong diu|mui trai cay|huong trai cay)\\b");
    private static final Pattern UNSCENTED = Pattern.compile("\\b(khong mui huong|khong mui|khong huong lieu|khong thom|khong chua huong lieu|fragrance free|unscented)\\b");
    private static final Pattern AUDIENCE = Pattern.compile("\\b(cho nu|danh cho nu|phai nu|phu nu|cho nam|danh cho nam|phai nam|nam gioi)\\b");
    private static final Pattern FILLER = Pattern.compile("\\b(tu van|goi y|de xuat|can tim|muon tim|nen mua|nen dung|danh cho|co gia|san pham|con loai|loai khac|mon khac|san pham khac|tuong tu|re hon|gia thap hon|re nhat|dat hon|cua hang ay|cua hang do|cua hang dang chon|con hang|ton kho|hien co|dang co|co san|con san|ngan sach|thuong hieu|giu nguyen|khong gioi han gia|bo gioi han gia|ngan sach linh hoat)\\b");
    private static final Pattern CARD_PRICE = Pattern.compile("\\[catalog-price:(\\d{1,9})\\]");
    private static final Set<String> STOP = Set.of("tu", "den", "toi", "dong", "d", "k", "nghin", "ngan", "trieu", "hang", "giup", "cac", "mot", "vai", "them", "ay", "do", "nay", "tai", "cua", "chon", "dang", "nu", "nam", "di", "hon", "nhu", "vay", "co", "gia", "muc", "gia ca", "moi", "nua", "nhe", "thoi", "uu", "tien", "khoang", "tam", "coi", "no", "lung", "check", "xem", "kiem", "tra", "thi", "tri", "giam", "ngua", "con");

    public record Context(Map<String, Object> filters, boolean stockOnly, boolean recommendation) {
        public Context { filters = Collections.unmodifiableMap(new LinkedHashMap<>(filters)); }
        public boolean usable() { return recommendation && filters.containsKey("category"); }
    }

    public static Context resolve(AdvisorChatService.Question question) {
        Map<String, Object> state = new LinkedHashMap<>();
        boolean stock = false;
        String latestAssistant = "";
        // Replay turns in order so an accepted budget change remains active on the next follow-up.
        if (question.history() != null) for (var turn : question.history()) {
            if ("assistant".equals(turn.role())) { latestAssistant = turn.content(); continue; }
            if (!"user".equals(turn.role())) continue;
            String historical = resolveConfirmation(normalized(turn.content()), latestAssistant);
            if (INFO.matcher(historical).find()) continue;
            String previous = (String) state.get("category");
            if (applyTurn(state, historical, latestAssistant)) {
                if (!Objects.equals(previous, state.get("category"))) stock = false;
                stock = (STOCK.matcher(historical).find() || stock) && !noStock(historical);
            }
        }
        String text = resolveConfirmation(normalized(question.message()), latestAssistant);
        var parsed = parse(text);
        boolean detail = INFO.matcher(text).find() && !SHOP.matcher(text).find();
        boolean fresh = !parsed.categories().isEmpty();
        boolean follow = state.containsKey("category") && isFollow(text, parsed);
        boolean recommendation = !detail && (fresh || follow);
        if (parsed.categories().size() > 1 || !recommendation) return new Context(Map.of(), false, false);
        String priorCategory = (String) state.get("category");
        applyTurn(state, text, latestAssistant);
        if (fresh && !Objects.equals(priorCategory, state.get("category"))) stock = false;
        stock = STOCK.matcher(text).find() || stock;
        if (noStock(text)) stock = false;
        if (stock) state.put("inStockOnly", true); else state.remove("inStockOnly");
        return new Context(state, stock, true);
    }

    private static String resolveConfirmation(String text, String latestAssistant) {
        if (text.matches("(?:co|duoc|ok|dong y|vang|uh|u|co nhe|duoc nhe)[.!?]*")) {
            String previous = TextUtils.fold(latestAssistant);
            if (previous.contains("lua chon co gia thap hon")) return "re hon";
            if (previous.contains("co san pham cung loai, nhung chua xac minh")) return "bo tieu chi van de da";
        }
        return text;
    }

    private static boolean isFollow(String text, QueryInterpreter.Interpretation parsed) {
        return text.equals("bo tieu chi van de da") || FOLLOW.matcher(text).find() || parsed.minPrice() != null || parsed.maxPrice() != null
                || !parsed.skins().isEmpty() || !parsed.concerns().isEmpty()
                || text.matches("^(?:cua|hang|thuong hieu)\\s+.+") || text.matches(".*\\b(khong huong lieu|khong mui|fragrance free)\\b.*");
    }

    private static boolean applyTurn(Map<String, Object> state, String text, String latestAssistant) {
        var parsed = parse(text);
        Integer oldMin = state.get("minPrice") instanceof Integer n ? n : null;
        if (!apply(state, text)) return false;
        if (parsed.categories().isEmpty() && parsed.minPrice() == null && parsed.maxPrice() == null
                && (phrase(text, "re hon") || phrase(text, "gia thap hon"))) {
            var prices = CARD_PRICE.matcher(latestAssistant);
            Integer reference = null;
            while (prices.find()) {
                int price = Integer.parseInt(prices.group(1));
                if (price > 0 && (reference == null || price < reference)) reference = price;
            }
            if (reference == null) reference = oldMin;
            if (reference != null && reference > 0) {
                state.remove("minPrice");
                int ceiling = reference - 1;
                if (state.get("maxPrice") instanceof Integer max) ceiling = Math.min(ceiling, max);
                state.put("maxPrice", ceiling);
            }
        }
        return true;
    }

    private static boolean phrase(String text, String value) {
        return Pattern.compile("\\b" + Pattern.quote(value) + "\\b").matcher(text).find();
    }

    private static boolean noStock(String text) {
        return text.matches(".*\\b(khong can kiem tra ton kho|khong can con hang|khong can cua hang)\\b.*");
    }

    private static QueryInterpreter.Interpretation parse(String text) {
        return QueryInterpreter.interpret(text, Map.of(), Map.of(), Map.of());
    }

    private static String normalized(String input) {
        String s = TextUtils.fold(input);
        // Normalize Vietnamese thousands separators and colloquial prices before parsing.
        s = s.replaceAll("(?<=\\d)[.,](?=\\d{3}(?:\\D|$))", "");
        s = s.replaceAll("(?<=\\d),(?=\\d)", ".");
        if (!s.matches(".*\\d\\s*(?:k|nghin|ngan|trieu|tr|dong|d)?\\s*(?:den|toi|-|~)\\s*\\d.*"))
            s = s.replaceAll("\\b(ngan sach|gia)\\s+(?:khoang|tam)\\s+(?=\\d)", "toi da ");
        return s;
    }

    private static boolean apply(Map<String, Object> state, String text) {
        var p = parse(text);
        if (p.categories().size() > 1) return false;
        boolean explicit = !p.categories().isEmpty();
        boolean follow = state.containsKey("category") && isFollow(text, p);
        if (!explicit && !follow) return false;
        if (text.equals("bo tieu chi van de da")) { state.remove("concerns"); return true; }
        if (explicit) {
            String category = p.categories().iterator().next();
            if (!category.equals(state.get("category")) || !text.matches(".*\\b(vay|con loai|loai khac|tuong tu|re hon|dat hon|cua hang|ton kho|con hang|hien co|dang co|co san)\\b.*")) state.clear();
            else if (List.of("sua tam", "duong the", "dau xa", "kem u toc", "dau goi kho").stream().anyMatch(type -> phrase(text, type))) state.remove("productType");
            state.put("category", category);
            for (String type : List.of("sua tam", "duong the", "dau xa", "kem u toc", "dau goi kho")) {
                if (phrase(text, type)) { state.put("productType", type); break; }
            }
        }
        if (p.minPrice() != null || p.maxPrice() != null) {
            state.remove("minPrice"); state.remove("maxPrice");
            if (p.minPrice() != null) state.put("minPrice", p.minPrice());
            if (p.maxPrice() != null) state.put("maxPrice", p.maxPrice());
        }
        if (text.matches(".*\\b(khong gioi han gia|bo gioi han gia|ngan sach linh hoat)\\b.*")) {
            state.remove("minPrice"); state.remove("maxPrice");
        }
        if (!p.skins().isEmpty() && p.skins().size() == 1) state.put("skinType", p.skins().iterator().next());
        if (!p.concerns().isEmpty()) state.put("concerns", List.copyOf(p.concerns()));
        if (text.matches(".*\\b(khong huong lieu|khong chua huong lieu|fragrance free)\\b.*")) state.put("scentPreference", "FRAGRANCE_FREE");
        else if (UNSCENTED.matcher(text).find()) state.put("scentPreference", "UNSCENTED");
        else if (SCENT.matcher(text).find()) state.put("scentPreference", "FRAGRANT");
        var audience = AUDIENCE.matcher(text);
        if (audience.find()) state.put("audiencePreference", audience.group().endsWith("nu") || audience.group().equals("phu nu") ? "WOMEN" : "MEN");
        if (text.matches(".*\\b(re hon|gia thap hon|re nhat|gia thap nhat)\\b.*")) state.put("cheapest", true);
        if (text.matches(".*\\b(khuyen mai|giam gia|sale)\\b.*")) state.put("saleOnly", true);
        // Separate conversational words from actual product/brand keywords. Unrecognized substantive words remain hard filters.
        String cleaned = FILLER.matcher(SCENT.matcher(UNSCENTED.matcher(AUDIENCE.matcher(text).replaceAll(" ")).replaceAll(" ")).replaceAll(" ")).replaceAll(" ");
        cleaned = cleaned.replaceAll("\\b(dau goi kho|sua tam|duong the|dau xa|kem u toc|khuyen mai|giam gia|sale|gia thap nhat|khong can kiem tra|khong can|kiem tra)\\b", " ");
        cleaned = cleaned.replaceAll("\\b(cua hang toi chon|cua hang hien tai|cua hang|chi nhanh|toi bi|(?:tri |giam |ngua )?mun lung|phu hop|cho minh|cho toi)\\b", " ");
        cleaned = cleaned.replaceAll("\\bkhong[?!.]*$", " ");
        var terms = parse(cleaned).terms().stream().map(t -> t.replaceAll("[^a-z0-9]", "")).filter(t -> !t.isBlank() && !STOP.contains(t)).toList();
        // Bare amounts are already handled by the price parser; retain product sizes such as 500ml.
        if (!terms.isEmpty()) state.put("keywords", String.join(" ", terms));
        return true;
    }
}
