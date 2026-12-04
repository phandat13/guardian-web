package com.guardian.web;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.guardian.web.advisor.AdvisorService;
import com.guardian.web.advisor.AdvisorTools;
import com.guardian.web.catalog.*;
import com.guardian.web.catalog.CatalogDtos.ProductCard;
import org.junit.jupiter.api.Test;
import java.util.*;
import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

class AdvisorToolsTest {
    private final ProductRepository repo = mock(ProductRepository.class);
    private final InventoryRepository inventory = mock(InventoryRepository.class);
    private final StoreRepository stores = mock(StoreRepository.class);
    private final ProductService products = mock(ProductService.class);
    private final AdvisorTools tools = new AdvisorTools(repo, inventory, stores, products, mock(AdvisorService.class));
    private final ObjectMapper json = new ObjectMapper();

    @Test
    void inStockAndBudgetFiltersAreAppliedBeforeRanking() throws Exception {
        when(stores.existsById(2L)).thenReturn(true);
        when(inventory.findAvailableProductIds(2L)).thenReturn(List.of(7L, 8L, 9L));
        var all = new ArrayList<Product>();
        for (long i = 1; i <= 6; i++) all.add(product(i, 100000, 1000)); // more popular but out of stock
        all.add(product(7L, 120000, 10));
        all.add(product(8L, 220000, 900)); // over budget
        var wrong = product(9L, 90000, 800); wrong.setCategory(ProductCategory.SHAMPOO); all.add(wrong);
        when(repo.findByActiveTrue()).thenReturn(all);
        var card = mock(ProductCard.class); when(card.id()).thenReturn(7L);
        when(products.toCards(anyList(), eq(2L))).thenAnswer(invocation -> {
            List<Product> selected = invocation.getArgument(0);
            assertEquals(List.of(7L), selected.stream().map(Product::getId).toList());
            return List.of(card);
        });
        var result = tools.execute("getStoreProducts", json.readTree("""
                {"category":"BODY","productType":"sữa tắm","maxPrice":200000}
                """), 2L, Set.of());
        assertEquals(List.of(card), result.cards());
    }

    @Test
    void storeIsRequiredAndUnknownToolOrProductIsRejected() throws Exception {
        var args = json.readTree("{}");
        assertTrue(tools.execute("getStoreProducts", args, null, Set.of()).cards().isEmpty());
        verifyNoInteractions(repo, inventory, products);
        assertThrows(IllegalArgumentException.class, () -> tools.execute("deleteProducts", args, null, Set.of()));
        assertThrows(IllegalArgumentException.class, () -> tools.execute("getProductDetails", json.readTree("{\"productId\":42}"), null, Set.of()));
        assertThrows(IllegalArgumentException.class, () -> tools.execute("searchProducts", json.readTree("{\"maxPrice\":-5}"), null, Set.of()));
    }

    @Test
    void ranksDocumentedFragranceAndDoesNotRelaxBudget() throws Exception {
        var aromatic = product(1L, 180000, 1); aromatic.setCategory(ProductCategory.SHAMPOO); aromatic.setDescription("Hương thơm dịu nhẹ");
        var unknown = product(2L, 150000, 999); unknown.setCategory(ProductCategory.SHAMPOO);
        var expensive = product(3L, 700000, 999); expensive.setCategory(ProductCategory.SHAMPOO); expensive.setDescription("Hương thơm");
        when(repo.findByActiveTrue()).thenReturn(List.of(unknown, expensive, aromatic));
        when(products.toCards(anyList(), isNull())).thenAnswer(invocation -> {
            List<Product> selected = invocation.getArgument(0);
            assertEquals(List.of(1L, 2L), selected.stream().map(Product::getId).toList());
            return List.of();
        });
        tools.execute("searchProducts", json.readTree("{\"category\":\"SHAMPOO\",\"maxPrice\":600000,\"scentPreference\":\"FRAGRANT\"}"), null, Set.of());
        verify(products).toCards(anyList(), isNull());
    }

    @Test
    void keywordSearchFallsBackToPartialMatchesInsteadOfNothing() throws Exception {
        var niacinamide = product(1L, 250000, 10); niacinamide.setCategory(ProductCategory.SERUM);
        niacinamide.setName("Serum Niacinamide 10%"); niacinamide.setKeyIngredients("Niacinamide, Zinc");
        var other = product(2L, 150000, 500); other.setCategory(ProductCategory.SERUM); other.setName("Serum cấp ẩm HA");
        when(repo.findByActiveTrue()).thenReturn(List.of(other, niacinamide));
        when(products.toCards(anyList(), isNull())).thenAnswer(invocation -> {
            List<Product> selected = invocation.getArgument(0);
            assertEquals(List.of(1L), selected.stream().map(Product::getId).toList());
            return List.of();
        });
        // "mờ thâm" is not in the data, but "niacinamide" is: return the partial match and flag it.
        var result = tools.execute("searchProducts", json.readTree("{\"query\":\"niacinamide mo tham\"}"), null, Set.of());
        @SuppressWarnings("unchecked") var data = (Map<String, Object>) result.data();
        assertEquals(Boolean.TRUE, data.get("relaxedKeywords"));
    }

    @Test
    void stockWithoutSelectedStoreListsBranchesThatHaveIt() throws Exception {
        var a = new CatalogDtos.StockInfo(1L, "Bến Thành", "Q1", "HIGH", "Còn nhiều", true, "addr", "HCM", "Quận 1", null, 12);
        var b = new CatalogDtos.StockInfo(2L, "Thảo Điền", "Q2", "OUT", "Hết hàng", false, "addr", "HCM", "Thủ Đức", null, 0);
        when(products.availability(5L, null, null)).thenReturn(List.of(a, b));
        var result = tools.execute("checkStock", json.readTree("{\"productId\":5}"), null, Set.of(5L));
        @SuppressWarnings("unchecked") var data = (Map<String, Object>) result.data();
        assertEquals(1L, data.get("storesInStock"));
        assertEquals(1, ((List<?>) data.get("inStock")).size());
    }

    @Test
    void toolDefinitionsAreUniqueAndIncludeConsultantTools() {
        var names = AdvisorTools.definitions().stream()
                .map(d -> (String) ((Map<?, ?>) d.get("function")).get("name")).toList();
        assertEquals(names.size(), new HashSet<>(names).size());
        assertTrue(names.containsAll(List.of("searchProducts", "adviseSkincare", "getProductDetails", "checkStock",
                "getPromotions", "findStores", "getShoppingInfo", "trackOrder")));
    }

    private Product product(long id, int price, int popularity) {
        var p = new Product(); p.setId(id); p.setCategory(ProductCategory.BODY); p.setName("Sữa tắm");
        p.setBrand("Demo"); p.setPrice(price); p.setPopularity(popularity); return p;
    }
}
