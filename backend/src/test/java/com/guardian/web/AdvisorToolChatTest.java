package com.guardian.web;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.guardian.web.advisor.AdvisorChatService.Question;
import com.guardian.web.advisor.AdvisorChatService.Turn;
import com.guardian.web.advisor.AdvisorToolChat;
import com.guardian.web.advisor.AdvisorTools;
import com.guardian.web.catalog.CatalogDtos.ProductCard;
import com.guardian.web.skin.SkinProfileService.Profile;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.mock.http.client.MockClientHttpResponse;
import org.springframework.web.client.RestClient;
import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.util.*;
import java.util.concurrent.atomic.AtomicInteger;
import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

class AdvisorToolChatTest {
    @Test
    void executesToolAndReturnsOnlyGroundedCards() throws Exception {
        var json = new ObjectMapper();
        var tools = mock(AdvisorTools.class);
        var card = mock(ProductCard.class); when(card.id()).thenReturn(7L);
        when(tools.execute(eq("getStoreProducts"), any(), eq(2L), anySet()))
                .thenReturn(new AdvisorTools.Result(Map.of("total", 1, "productId", 7), List.of(card)));
        var count = new AtomicInteger();
        var provider = RestClient.builder().baseUrl("http://localhost:9999").requestInterceptor((request, body, execution) -> {
            var payload = json.readTree(body);
            if (count.getAndIncrement() == 0) {
                assertEquals(AdvisorTools.definitions().size(), payload.path("tools").size());
                assertTrue(payload.path("messages").get(0).path("content").asText().contains("storeId=2"));
                assertTrue(payload.path("messages").get(1).path("content").asText().contains("200k"));
                return response(HttpStatus.OK, """
                        {"choices":[{"message":{"role":"assistant","content":null,"tool_calls":[{"id":"call_1","type":"function","function":{"name":"getStoreProducts","arguments":"{\\"maxPrice\\":200000}"}}]}}]}
                        """);
            }
            var messages = payload.path("messages");
            var tool = messages.get(messages.size()-1);
            assertEquals("tool", tool.path("role").asText());
            assertEquals("call_1", tool.path("tool_call_id").asText());
            assertEquals(7, json.readTree(tool.path("content").asText()).path("productId").asInt());
            return response(HttpStatus.OK, """
                    {"choices":[{"message":{"content":"Có một lựa chọn phù hợp trong dữ liệu bản mẫu."}}]}
                    """);
        }).build();
        var result = new AdvisorToolChat(tools, json).run(provider, "test-model", true,
                new Question("Sản phẩm hiện có của cửa hàng ấy", null, 2L, List.of(new Turn("user", "Sữa tắm dưới 200k"))));
        assertEquals("connected", result.status());
        assertEquals(List.of(card), result.reply().products());
        assertEquals(2, count.get());
    }

    @Test
    void providerFailureReturnsStatusWithoutInventingProducts() {
        var tools = mock(AdvisorTools.class);
        var provider = RestClient.builder().baseUrl("http://localhost:9999").requestInterceptor((r,b,e) -> response(HttpStatus.TOO_MANY_REQUESTS, "{}")).build();
        var result = new AdvisorToolChat(tools, new ObjectMapper()).run(provider, "test", true, new Question("Sữa tắm", null, null, List.of()));
        assertEquals("rate_limited", result.status());
        assertNull(result.reply());
        verifyNoInteractions(tools);
    }

    @Test
    void showMarkerPicksCardsHidesControlLinesAndReturnsSuggestions() throws Exception {
        var json = new ObjectMapper();
        var tools = mock(AdvisorTools.class);
        var a = mock(ProductCard.class); when(a.id()).thenReturn(7L);
        var b = mock(ProductCard.class); when(b.id()).thenReturn(8L);
        when(tools.execute(eq("searchProducts"), any(), isNull(), anySet()))
                .thenReturn(new AdvisorTools.Result(Map.of("total", 2), List.of(a, b)));
        var count = new AtomicInteger();
        var provider = RestClient.builder().baseUrl("http://localhost:9999").requestInterceptor((request, body, execution) -> {
            if (count.getAndIncrement() == 0) return response(HttpStatus.OK, """
                    {"choices":[{"message":{"role":"assistant","content":null,"tool_calls":[{"id":"c1","type":"function","function":{"name":"searchProducts","arguments":"{\\"category\\":\\"SUNSCREEN\\",\\"skinType\\":\\"OILY\\"}"}}]}}]}
                    """);
            return response(HttpStatus.OK, """
                    {"choices":[{"message":{"content":"Da dầu thì mình nghiêng về **B** vì kết cấu gel mỏng nhẹ.\\n[[show: 8, 999]]\\n[[next: Có loại rẻ hơn không? | Cửa hàng nào còn hàng?]]"}}]}
                    """);
        }).build();
        var reply = new AdvisorToolChat(tools, json).run(provider, "m", true,
                new Question("Kem chống nắng cho da dầu", null, null, List.of())).reply();
        assertEquals(List.of(b), reply.products());               // 999 was never returned by a tool -> ignored
        assertEquals(List.of("Có loại rẻ hơn không?", "Cửa hàng nào còn hàng?"), reply.suggestions());
        assertFalse(reply.answer().contains("[["));
        assertEquals("ai", reply.source());
    }

    @Test
    void priceClaimWithoutLookupIsSentBackForGrounding() throws Exception {
        var json = new ObjectMapper();
        var tools = mock(AdvisorTools.class);
        var count = new AtomicInteger();
        var provider = RestClient.builder().baseUrl("http://localhost:9999").requestInterceptor((request, body, execution) -> {
            if (count.getAndIncrement() == 0) return response(HttpStatus.OK, """
                    {"choices":[{"message":{"content":"Bạn thử sữa rửa mặt X giá 189.000đ nhé."}}]}
                    """);
            var messages = json.readTree(body).path("messages");
            assertTrue(messages.get(messages.size() - 1).path("content").asText().contains("Nhắc từ hệ thống"));
            return response(HttpStatus.OK, """
                    {"choices":[{"message":{"content":"Bạn cho mình biết da bạn thuộc loại nào nhé?"}}]}
                    """);
        }).build();
        var reply = new AdvisorToolChat(tools, json).run(provider, "m", true,
                new Question("Sữa rửa mặt nào tốt?", null, null, List.of())).reply();
        assertEquals(2, count.get());
        assertEquals("Bạn cho mình biết da bạn thuộc loại nào nhé?", reply.answer());
        assertTrue(reply.products().isEmpty());
    }

    @Test
    void smallTalkIsAnsweredByTheModelWithoutTools() {
        var tools = mock(AdvisorTools.class);
        var provider = RestClient.builder().baseUrl("http://localhost:9999").requestInterceptor((r, b, e) -> response(HttpStatus.OK, """
                {"choices":[{"message":{"content":"Chào bạn! Hôm nay bạn muốn chăm sóc da, tóc hay tìm quà tặng?"}}]}
                """)).build();
        var outcome = new AdvisorToolChat(tools, new ObjectMapper()).run(provider, "m", false, new Question("hello", null, null, List.of()));
        assertEquals("connected", outcome.status());
        assertTrue(outcome.reply().answer().startsWith("Chào bạn"));
        verify(tools, never()).execute(anyString(), any(), any(), anySet());
    }

    @Test
    void sendsOnlySkinTypeAndConcernsFromTheOptedInProfile() {
        var json = new ObjectMapper();
        var tools = mock(AdvisorTools.class);
        var provider = RestClient.builder().baseUrl("http://localhost:9999").requestInterceptor((request, body, execution) -> {
            String prompt = json.readTree(body).path("messages").get(0).path("content").asText();
            assertTrue(prompt.contains("Loại da: DRY"));
            assertTrue(prompt.contains("TIGHT_DRY"));
            assertFalse(prompt.contains("storeId=54"));
            assertFalse(prompt.contains("2031-02-03"));
            assertFalse(prompt.contains("97"));
            return response(HttpStatus.OK, """
                    {"choices":[{"message":{"content":"Bạn muốn tìm loại mỹ phẩm nào?"}}]}
                    """);
        }).build();
        var profile = new Profile(54, "DRY", List.of("TIGHT_DRY"), 97, 96, Instant.parse("2031-02-03T00:00:00Z"), false, true, null);
        var question = new Question("Gợi ý theo hồ sơ da của tôi", null, null, List.of());
        assertEquals("connected", new AdvisorToolChat(tools, json).run(provider, "m", false, question, profile).status());
    }

    private static MockClientHttpResponse response(HttpStatus status, String json) {
        var response = new MockClientHttpResponse(json.getBytes(StandardCharsets.UTF_8), status);
        response.getHeaders().setContentType(MediaType.APPLICATION_JSON);
        return response;
    }
}
