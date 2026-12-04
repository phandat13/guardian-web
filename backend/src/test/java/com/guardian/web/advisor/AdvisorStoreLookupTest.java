package com.guardian.web.advisor;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.guardian.web.advisor.AdvisorChatService.Question;
import com.guardian.web.catalog.CatalogDtos.StoreDto;
import com.guardian.web.catalog.CatalogDtos.ProductCard;
import org.junit.jupiter.api.Test;
import java.util.*;
import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

class AdvisorStoreLookupTest {
    private final AdvisorTools tools = mock(AdvisorTools.class);
    private final AdvisorToolChat chat = new AdvisorToolChat(tools, new ObjectMapper());
    private final StoreDto branch = new StoreDto(1L, "BT", "Bến Thành", "Trung tâm", "Quận 1", "09:00–22:00", "TP. Hồ Chí Minh", "Quận 1", null, null, null);

    @Test void listsNamedBranchesWithoutModel() {
        when(tools.allStores()).thenReturn(List.of(branch));
        var reply = chat.storeLookup(new Question("Guardian có cửa hàng nào ở quận 1?", null, null, List.of()));
        assertNotNull(reply);
        assertTrue(reply.answer().contains("Bến Thành"));
    }

    @Test void namedBranchSearchUsesActualIdAndInStockFilter() {
        when(tools.allStores()).thenReturn(List.of(branch));
        var card = mock(ProductCard.class);
        when(tools.execute(eq("searchProducts"), any(), eq(1L), anySet())).thenAnswer(invocation -> {
            com.fasterxml.jackson.databind.JsonNode args = invocation.getArgument(1);
            assertEquals("BODY", args.path("category").asText());
            assertEquals("sua tam", args.path("productType").asText());
            assertTrue(args.path("inStockOnly").asBoolean());
            return new AdvisorTools.Result(Map.of(), List.of(card));
        });
        var reply = chat.storeLookup(new Question("Sữa tắm còn hàng tại cửa hàng Bến Thành không?", null, null, List.of()));
        assertNotNull(reply);
        assertEquals(List.of(card), reply.products());
        assertTrue(reply.answer().contains("Bến Thành"));
    }

    @Test void requestsStoreWhenNotSelected() {
        when(tools.allStores()).thenReturn(List.of(branch));
        var reply = chat.storeLookup(new Question("Cửa hàng hiện tại có gì?", null, null, List.of()));
        assertNotNull(reply);
        assertTrue(reply.answer().contains("chọn cửa hàng"));
    }
}
