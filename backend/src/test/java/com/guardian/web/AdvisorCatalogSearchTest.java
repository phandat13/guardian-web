package com.guardian.web;

import com.guardian.web.advisor.AdvisorCatalogSearch;
import com.guardian.web.catalog.CatalogDtos.ProductCard;
import com.guardian.web.catalog.Concern;
import com.guardian.web.catalog.Product;
import com.guardian.web.catalog.ProductCategory;
import com.guardian.web.catalog.ProductRepository;
import com.guardian.web.catalog.ProductService;
import com.guardian.web.catalog.SkinType;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import java.util.List;

import static com.guardian.web.catalog.ProductCategory.*;
import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

class AdvisorCatalogSearchTest {
    private final ProductRepository repository = mock(ProductRepository.class);
    private final ProductService products = mock(ProductService.class);
    private final AdvisorCatalogSearch search = new AdvisorCatalogSearch(repository, products);

    @BeforeEach
    void mapCatalogProductsToCards() {
        when(products.toCards(anyList(), isNull())).thenAnswer(invocation -> {
            List<Product> selected = invocation.getArgument(0);
            return selected.stream().map(product -> {
                var card = mock(ProductCard.class);
                when(card.id()).thenReturn(product.getId());
                return card;
            }).toList();
        });
    }

    @Test
    void onlyThreeHighestRankedMatchesWithinRequestedCategoryAndSkinNeeds() {
        var right = List.of(oilyCleanser(1, "CeraVe", 10), oilyCleanser(2, "CeraVe", 20),
                oilyCleanser(3, "CeraVe", 30), oilyCleanser(4, "CeraVe", 40));
        when(repository.findByActiveTrue()).thenReturn(List.of(
                product(5, "CeraVe", "Dầu xả", HAIR_TREATMENT, 1000),
                product(6, "Colgate", "Bàn chải đánh răng", ORAL_CARE, 1000),
                product(7, "CeraVe", "Sữa rửa mặt cho da khô", CLEANSER, 1000),
                right.get(0), right.get(1), right.get(2), right.get(3)
        ));
        var result = search.find("Gợi ý sữa rửa mặt CeraVe cho da dầu mụn", null);
        assertEquals(List.of(4L, 3L, 2L), ids(result));
    }

    @Test
    void noUnrelatedProductFillsAnEmptyOrUnspecifiedTopic() {
        when(repository.findByActiveTrue()).thenReturn(List.of(
                product(1, "Bioderma", "Nước tẩy trang", MAKEUP_REMOVER, 500),
                oilyCleanser(2, "CeraVe", 400),
                product(3, "Guardian", "Dầu xả dưỡng tóc", HAIR_TREATMENT, 500)
        ));
        assertTrue(search.find("Guardian với Bioderma da dầu mụn nên dùng sữa rửa mặt của cái nào?", null).items().isEmpty());
        assertTrue(search.find("Gợi ý cho mình vài sản phẩm", null).items().isEmpty());
    }

    @Test
    void specificFormatAndBudgetStillApplyWhenOnlyOneProductMatches() {
        var conditioner = product(1, "La Roche-Posay", "Dầu xả", HAIR_TREATMENT, 10);
        conditioner.setPrice(98_000);
        var expensiveConditioner = product(2, "La Roche-Posay", "Dầu xả", HAIR_TREATMENT, 900);
        expensiveConditioner.setPrice(200_000);
        var hairOil = product(3, "La Roche-Posay", "Dầu dưỡng tóc", HAIR_TREATMENT, 1000);
        hairOil.setPrice(95_000);
        when(repository.findByActiveTrue()).thenReturn(List.of(conditioner, expensiveConditioner, hairOil));

        assertEquals(List.of(1L), ids(search.find("Dầu xả La Roche Posay dưới 100k", null)));
    }

    @Test
    void skincareBenefitDoesNotIntroduceAnUnrequestedCategory() {
        when(repository.findByActiveTrue()).thenReturn(List.of(
                product(1, "CeraVe", "Serum cấp ẩm", SERUM, 10),
                product(2, "CeraVe", "Kem dưỡng ẩm", MOISTURIZER, 900),
                product(3, "CeraVe", "Serum làm sáng da", SERUM, 1000)
        ));
        assertEquals(List.of(1L), ids(search.find("Gợi ý serum dưỡng ẩm", null)));
    }

    private List<Long> ids(AdvisorCatalogSearch.Matches result) {
        return result.items().stream().map(ProductCard::id).toList();
    }

    private Product oilyCleanser(long id, String brand, int popularity) {
        var product = product(id, brand, "Sữa rửa mặt", CLEANSER, popularity);
        var skin = new SkinType();
        skin.setCode("OILY");
        product.getSkinTypes().add(skin);
        var concern = new Concern();
        concern.setCode("ACNE_PRONE");
        product.getConcerns().add(concern);
        return product;
    }

    private Product product(long id, String brand, String name, ProductCategory category, int popularity) {
        var product = new Product();
        product.setId(id);
        product.setBrand(brand);
        product.setName(name);
        product.setCategory(category);
        product.setPopularity(popularity);
        return product;
    }
}
