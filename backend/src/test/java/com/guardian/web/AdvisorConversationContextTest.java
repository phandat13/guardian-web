package com.guardian.web;

import com.guardian.web.advisor.AdvisorChatService.Question;
import com.guardian.web.advisor.AdvisorChatService.Turn;
import com.guardian.web.advisor.AdvisorConversationContext;
import org.junit.jupiter.api.Test;

import java.util.List;

import static org.junit.jupiter.api.Assertions.*;

class AdvisorConversationContextTest {
    private static final String REQUEST = "tôi cần tư vấn sản phẩm dầu gội thơm cho nữ có giá từ 400 đến 600";

    @Test
    void understandsNaturalVietnameseAndImplicitThousands() {
        var result = AdvisorConversationContext.resolve(new Question(REQUEST, null, null, List.of()));
        assertTrue(result.usable());
        assertEquals("SHAMPOO", result.filters().get("category"));
        assertEquals(400000, result.filters().get("minPrice"));
        assertEquals(600000, result.filters().get("maxPrice"));
        assertEquals("FRAGRANT", result.filters().get("scentPreference"));
        assertEquals("WOMEN", result.filters().get("audiencePreference"));
        assertFalse(result.filters().containsKey("keywords"));
        assertFalse(result.stockOnly());
    }

    @Test
    void retainsPreferencesWhenBudgetChangesOrStoreIsRequested() {
        var history = List.of(new Turn("user", REQUEST));
        var cheaper = AdvisorConversationContext.resolve(new Question("dưới 300k thôi", null, null, history));
        assertEquals(300000, cheaper.filters().get("maxPrice"));
        assertFalse(cheaper.filters().containsKey("minPrice"));
        assertEquals("FRAGRANT", cheaper.filters().get("scentPreference"));
        assertEquals("SHAMPOO", cheaper.filters().get("category"));
        var stock = AdvisorConversationContext.resolve(new Question("sản phẩm hiện có của cửa hàng ấy", null, 2L, history));
        assertTrue(stock.stockOnly());
        assertEquals(400000, stock.filters().get("minPrice"));
    }

    @Test
    void acceptsLowerPriceAndUsesActualPreviousPrice() {
        var history = List.of(new Turn("user", REQUEST), new Turn("assistant", "Bạn muốn mình tìm các lựa chọn có giá thấp hơn không?"));
        var cheaper = AdvisorConversationContext.resolve(new Question("Có", null, null, history));
        assertEquals(399999, cheaper.filters().get("maxPrice"));
        assertFalse(cheaper.filters().containsKey("minPrice"));
        assertFalse(cheaper.filters().containsKey("keywords"));
        var shown = List.of(new Turn("user", "dầu gội dưới 300k"), new Turn("assistant", "[catalog-id:5] [catalog-price:200000]"));
        var next = AdvisorConversationContext.resolve(new Question("có loại rẻ hơn không", null, null, shown));
        assertEquals(199999, next.filters().get("maxPrice"));
        assertFalse(next.filters().containsKey("keywords"));
    }

    @Test
    void retainsAcceptedBudgetOnNextTurn() {
        var history = List.of(new Turn("user", REQUEST),
                new Turn("assistant", "Bạn muốn mình tìm các lựa chọn có giá thấp hơn không?"),
                new Turn("user", "Có"), new Turn("assistant", "Mình tìm được một số dầu gội."));
        var next = AdvisorConversationContext.resolve(new Question("sản phẩm hiện có của cửa hàng ấy", null, 2L, history));
        assertEquals(399999, next.filters().get("maxPrice"));
        assertFalse(next.filters().containsKey("minPrice"));
        assertTrue(next.stockOnly());
    }

    @Test
    void recognizesNoFragranceWithoutConfusingItWithDryShampoo() {
        var result = AdvisorConversationContext.resolve(new Question("dầu gội không hương liệu dưới 200k", null, null, List.of()));
        assertEquals("FRAGRANCE_FREE", result.filters().get("scentPreference"));
        assertFalse(result.filters().containsKey("productType"));
    }

    @Test
    void changesCategoryAndLeavesDetailQuestionsToTools() {
        var history = List.of(new Turn("user", REQUEST));
        var result = AdvisorConversationContext.resolve(new Question("tư vấn sữa rửa mặt cho da dầu", null, null, history));
        assertEquals("CLEANSER", result.filters().get("category"));
        assertEquals("OILY", result.filters().get("skinType"));
        assertFalse(result.filters().containsKey("maxPrice"));
        assertFalse(AdvisorConversationContext.resolve(new Question("sản phẩm đầu tiên có thành phần gì", null, null, history)).usable());
    }
    @Test
    void freshBodyWashRequestDoesNotKeepOldAcneConstraint() {
        var history = List.of(new Turn("user", "tôi bị mụn lưng thì sữa tắm nào phù hợp. tôi cần nó thơm và phù hợp cho nữ"));
        var first = AdvisorConversationContext.resolve(new Question(history.get(0).content(), null, null, List.of()));
        assertEquals(List.of("ACNE_PRONE"), first.filters().get("concerns"));
        assertFalse(first.filters().containsKey("keywords"));
        var next = AdvisorConversationContext.resolve(new Question("sữa tắm phù hợp cho nữ", null, null, history));
        assertFalse(next.filters().containsKey("concerns"));
        var bare = AdvisorConversationContext.resolve(new Question("sữa tắm", null, null, history));
        assertEquals("sua tam", bare.filters().get("productType"));
        assertFalse(bare.filters().containsKey("keywords"));
        assertFalse(bare.filters().containsKey("concerns"));
        var stock = AdvisorConversationContext.resolve(new Question("sữa tắm ở cửa hàng tôi chọn", null, 2L, history));
        assertTrue(stock.stockOnly());
    }

    @Test
    void acceptedAlternativesDoNotClaimAcneSuitability() {
        var history = List.of(new Turn("user", "sữa tắm trị mụn lưng"),
                new Turn("assistant", "Có sản phẩm cùng loại, nhưng chưa xác minh phù hợp với vấn đề da bạn nêu. Bạn muốn xem không?"));
        var result = AdvisorConversationContext.resolve(new Question("Có", null, null, history));
        assertTrue(result.usable());
        assertFalse(result.filters().containsKey("concerns"));
    }
}
