package com.guardian.web.advisor;

import com.guardian.web.catalog.CatalogDtos.ProductCard;
import com.guardian.web.catalog.Department;
import com.guardian.web.catalog.Product;
import com.guardian.web.catalog.ProductCategory;
import com.guardian.web.catalog.ProductRepository;
import com.guardian.web.catalog.ProductService;
import com.guardian.web.catalog.QueryInterpreter;
import com.guardian.web.common.TextUtils;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.Comparator;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.regex.Pattern;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class AdvisorCatalogSearch {
    static final int LIMIT = 3;

    private static final Pattern CONVERSATION = Pattern.compile(
            "\\b(tu van|goi y|de xuat|nen (dung|mua|chon)|dung (the nao|nhu the nao)|co nen|co hop|cho minh|cho toi|giup minh|giup toi|"
                    + "xin chao|hello|please|mua o guardian|tai guardian|o guardian|thuong hieu|so sanh|khac nhau|khac gi|"
                    + "cach dung|huong dan su dung|thanh phan|cong dung|dung tich|bao nhieu|con hang|ton kho|loai nao|cai nao|"
                    + "khuyen mai|giam gia|dang sale|re nhat|re hon|thay the|dang dung|co tot khong|co khong|la gi|"
                    + "duoc khong|cua minh|cua toi|kem theo|cai|cua|day|nay|voi|vs)\\b");
    private static final Pattern SALE = Pattern.compile("\\b(khuyen mai|giam gia|sale)\\b");
    private static final Pattern CHEAPEST = Pattern.compile("\\b(re nhat|gia thap nhat)\\b");
    private static final Pattern ADVISOR_REFERENCE = Pattern.compile("\\b(nay|do|tren|cung loai|tuong tu|re hon|re nhat)\\b");
    private static final List<String> SPECIFIC_TYPES = List.of("dau xa", "kem u toc", "sua tam", "duong the");

    private final ProductRepository productRepo;
    private final ProductService products;

    public record Matches(boolean explicitCriteria, List<ProductCard> items) {}

    public Matches find(String question, Long storeId) {
        return find(question, storeId, false);
    }

    public Matches findInStock(String question, Long storeId) {
        if (storeId == null) return new Matches(false, List.of());
        return find(question, storeId, true);
    }

    private Matches find(String question, Long storeId, boolean inStockOnly) {
        String text = TextUtils.fold(question);
        if (!text.chars().anyMatch(Character::isLetterOrDigit)) return new Matches(false, List.of());
        // Keep the original terms for modifiers such as a requested sale or a specific hair-care format.
        String initialCleaned = CONVERSATION.matcher(text).replaceAll(" ");

        final String cleaned = inStockOnly
                ? initialCleaned.replaceAll("\\b(san pham|hien co|dang co|co san|con san|tai|cua hang|da chon|dang chon|ay|do|o)\\b", " ")
                : initialCleaned;
        var catalog = productRepo.findByActiveTrue();
        var brands = catalog.stream().map(Product::getBrand).map(AdvisorCatalogSearch::words).distinct()
                .filter(brand -> !brand.isBlank() && contains(cleaned, brand)).collect(Collectors.toSet());

        String query = cleaned;
        for (var brand : brands.stream().sorted(Comparator.comparingInt(String::length).reversed()).toList()) {
            query = query.replaceAll("(?<![a-z0-9])" + Pattern.quote(brand).replace(" ", "\\E\\W+\\Q") + "(?![a-z0-9])", " ");
        }
        var parsed = QueryInterpreter.interpret(query, Map.of(), Map.of(), Map.of());
        var categories = new HashSet<>(parsed.categories());
        boolean hydrate = categories.size() > 1 && contains(text, "duong am") && !contains(text, "kem duong");
        if (categories.size() > 1 && !contains(text, "kem duong")) categories.remove("MOISTURIZER");
        if (contains(text, "serum chong nang") || contains(text, "tinh chat chong nang")) categories.remove("SERUM");
        if (contains(text, "kem nen chong nang")) categories.remove("SUNSCREEN");

        var formats = SPECIFIC_TYPES.stream().filter(type -> contains(text, type)).toList();
        var terms = parsed.terms().stream().map(AdvisorCatalogSearch::words)
                .filter(term -> !term.isBlank() && !Set.of("sale", "hang", "giup", "cac").contains(term)).toList();
        boolean skincare = !parsed.skins().isEmpty() || !parsed.concerns().isEmpty();
        if (categories.isEmpty() && brands.isEmpty() && terms.isEmpty() && !skincare) {
            return new Matches(false, List.of());
        }

        Comparator<Product> order = CHEAPEST.matcher(text).find()
                ? Comparator.comparingInt(Product::getPrice)
                : Comparator.comparingInt((Product p) -> (int) parsed.concerns().stream().filter(p::hasConcern).count()).reversed()
                .thenComparing(Comparator.comparingInt(Product::getPopularity).reversed());
        boolean sale = SALE.matcher(text).find();
        var selected = catalog.stream()
                .filter(p -> brands.isEmpty() || brands.contains(words(p.getBrand())))
                .filter(p -> categories.isEmpty() || categories.contains(p.getCategory().name()))
                .filter(p -> !categories.isEmpty() || !skincare || p.getCategory().getDepartment() == Department.FACE)
                .filter(p -> matchesText(p, terms, hydrate))
                .filter(p -> formats.isEmpty() || formats.stream().anyMatch(format -> contains(p.getName(), format)))
                .filter(p -> parsed.skins().isEmpty() || parsed.skins().stream().anyMatch(p::hasSkinType))
                .filter(p -> parsed.concerns().isEmpty() || parsed.concerns().stream().anyMatch(p::hasConcern))
                .filter(p -> parsed.minPrice() == null || p.getPrice() >= parsed.minPrice())
                .filter(p -> parsed.maxPrice() == null || p.getPrice() <= parsed.maxPrice())
                .filter(p -> !sale || p.discountPercent() > 0)
                .sorted(order.thenComparing(Product::getId)).toList();
        var cards = inStockOnly
                ? products.toCards(selected, storeId).stream().filter(c -> c.stock() != null && c.stock().available()).limit(LIMIT).toList()
                : products.toCards(selected.stream().limit(LIMIT).toList(), storeId);
        return new Matches(!categories.isEmpty() || !brands.isEmpty() || skincare || parsed.minPrice() != null || parsed.maxPrice() != null, cards);
    }

    static boolean isFollowUp(String text) {
        return ADVISOR_REFERENCE.matcher(text).find();
    }

    private static boolean matchesText(Product product, List<String> terms, boolean hydrate) {
        if (terms.isEmpty() && !hydrate) return true;
        String productText = " " + words(identity(product)) + " ";
        return terms.stream().allMatch(term -> productText.contains(" " + term + " "))
                && (!hydrate || productText.contains(" duong am ") || productText.contains(" cap am ")
                || product.hasConcern("TIGHT_DRY"));
    }

    private static String identity(Product p) {
        return TextUtils.fold(p.getSearchText()) + " " + TextUtils.fold(p.getName()) + " " + TextUtils.fold(p.getBrand())
                + " " + TextUtils.fold(p.getSku()) + " " + TextUtils.fold(p.getVolumeLabel()) + " "
                + TextUtils.fold(p.getKeyIngredients()) + " " + TextUtils.fold(p.getBenefits());
    }

    private static boolean contains(String text, String phrase) {
        return (" " + words(text) + " ").contains(" " + phrase + " ");
    }

    private static String words(String text) {
        return TextUtils.fold(text).replaceAll("[^a-z0-9]+", " ").trim();
    }
}
