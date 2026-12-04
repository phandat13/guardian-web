package com.guardian.web.advisor;

import com.fasterxml.jackson.databind.JsonNode;
import com.guardian.web.advisor.AdvisorDtos.AiExplanation;
import com.guardian.web.advisor.AdvisorDtos.RecommendResponse;
import com.guardian.web.catalog.CatalogDtos.ProductCard;
import com.guardian.web.catalog.CatalogDtos.ProductDetail;
import com.guardian.web.catalog.ProductService;
import com.guardian.web.catalog.QueryInterpreter;
import com.guardian.web.common.TextUtils;
import com.guardian.web.skin.SkinProfileService.Profile;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.stereotype.Service;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientException;
import org.springframework.web.client.RestClientResponseException;

import java.net.InetSocketAddress;
import java.net.Proxy;
import java.net.URI;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.concurrent.Semaphore;
import java.util.regex.Pattern;

@Slf4j
@Service
public class AdvisorChatService {
    public record Turn(@NotNull @jakarta.validation.constraints.Pattern(regexp = "user|assistant") String role, @NotBlank @Size(max = 4000) String content) {}
    public record Question(@NotBlank @Size(max = 1000) String message, Long productId, Long storeId,
                           @Size(max = 12) List<@NotNull @Valid Turn> history) {}
    /** suggestions: các câu hỏi tiếp theo khách có thể bấm (chỉ có khi AI trả lời). */
    public record Reply(String answer, String source, List<ProductCard> products, String providerStatus, List<String> suggestions) {
        public Reply(String answer, String source, List<ProductCard> products, String providerStatus) {
            this(answer, source, products, providerStatus, null);
        }
    }
    public record ProviderStatus(String provider, boolean configured) {}
    private record Completion(String text, String status) {}

    private static final String GEMINI_URL = "https://generativelanguage.googleapis.com/v1beta/openai";
    private static final String INSTRUCTIONS = """
            Bạn là trợ lý mua sắm trong bản mẫu Guardian Việt Nam. Trả lời bằng tiếng Việt tự nhiên,
            ngắn gọn, theo ngữ cảnh hội thoại. Có thể giải thích cách chọn mỹ phẩm, đặt hàng và nhận hàng.
            Dùng tối đa 3 câu. Chỉ nêu sản phẩm trong danh sách đã lọc bên dưới, không thêm sản phẩm khác.
            Nếu danh sách rỗng, chỉ giải thích chung hoặc hỏi lại nhu cầu. Giá, tồn kho, thành phần và ưu đãi
            chỉ được nêu nếu có dữ liệu. Không chẩn đoán hay chỉ định điều trị.
            Khi thiếu thông tin, nêu phần còn thiếu hoặc hỏi một câu rõ ràng. Trả lời bằng văn bản thường.
            Quy trình của bản mẫu: giao tận nơi hoặc nhận tại cửa hàng; chỉ đến nhận khi có mã nhận.
            OTP, tích điểm và thanh toán là bản mẫu. Không yêu cầu dữ liệu cá nhân hay tài khoản thanh toán.
            """;

    private static final Pattern GREETING = Pattern.compile(
            "(?:xin chao|chao|hello|hi|hey)(?: (?:ban|ad|admin|guardian|a|nhe|toi can tu van))?");
    private static final Pattern SHOPPING_REQUEST = Pattern.compile(
            "\\b(goi y|de xuat|tu van|nen (dung|mua|chon)|tim|loai nao|cai nao|re nhat|re hon|san pham nao|mua gi)\\b");
    private static final Pattern EXPLICIT_PICK = Pattern.compile(
            "\\b(goi y|de xuat|tim)(?: cho (?:minh|toi|em))?(?: mot vai)? "
                    + "(san pham|loai|kem|sua|gel|dau|nuoc|serum|son|mat na)\\b");
    private static final Pattern PRODUCT_INFO = Pattern.compile(
            "\\b(so sanh|khac nhau|khac gi|cach dung|dung the nao|thanh phan|gia bao nhieu|"
                    + "huong dan|cong dung|dung tich|con hang|ton kho|co hop|co tot|co nen|"
                    + "buoi sang|buoi toi|bao quan|dung chung)\\b");

    private final ProductService products;
    private final AdvisorCatalogSearch search;
    private final RestClient provider;
    private final String model;
    private final boolean gemini;
    private final String providerName;
    private final Semaphore capacity = new Semaphore(4);
    private AdvisorToolChat toolChat;
    private AdvisorService advisor;

    @Autowired
    void configureRecommendations(AdvisorToolChat toolChat, AdvisorService advisor) {
        this.toolChat = toolChat;
        this.advisor = advisor;
    }

    public AdvisorChatService(ProductService products, AdvisorCatalogSearch search, RestClient.Builder builder,
                              @Value("${app.ai.gemini-api-key:}") String geminiKey,
                              @Value("${app.ai.gemini-model:gemini-3.1-flash-lite}") String geminiModel,
                              @Value("${app.ai.api-key:}") String key,
                              @Value("${app.ai.base-url:https://api.openai.com/v1}") String baseUrl,
                              @Value("${app.ai.model:gpt-4o-mini}") String model) {
        this.products = products;
        this.search = search;
        // Cấu hình cũ (OpenAI hoặc máy chủ tương thích) vẫn hoạt động khi không đặt khóa Gemini.
        gemini = !geminiKey.isBlank();
        this.model = gemini ? geminiModel : model;
        String endpoint = gemini ? GEMINI_URL : baseUrl;
        String token = (gemini ? geminiKey : key).strip();
        String host = URI.create(endpoint).getHost();
        providerName = gemini ? "Gemini" : "api.openai.com".equalsIgnoreCase(host) ? "OpenAI" : "AI tương thích OpenAI";

        var factory = new SimpleClientHttpRequestFactory();
        factory.setConnectTimeout(5000);
        factory.setReadTimeout(12000);
        String proxy = System.getenv("HTTPS_PROXY");
        if (proxy != null && !proxy.isBlank() && !"localhost".equals(host) && !"127.0.0.1".equals(host)) {
            URI uri = URI.create(proxy);
            factory.setProxy(new Proxy(Proxy.Type.HTTP, new InetSocketAddress(uri.getHost(), uri.getPort() > 0 ? uri.getPort() : 80)));
        }
        provider = token.isBlank() ? null : builder.baseUrl(endpoint).requestFactory(factory)
                .defaultHeaders(headers -> headers.setBearerAuth(token)).build();
    }

    public ProviderStatus status() {
        return new ProviderStatus(provider == null ? null : providerName, provider != null);
    }

    public Reply ask(Question question) {
        return ask(question, null);
    }

    public Reply ask(Question question, Profile profile) {
        String text = TextUtils.fold(question.message()).replaceAll("[?!,.]+$", "");

        // 1. Có nhà cung cấp AI: agent tự hiểu câu hỏi, tự tra cứu bằng công cụ và trả lời như nhân viên tư vấn.
        //    Các luật cố định bên dưới chỉ còn là phương án dự phòng khi AI lỗi, bận, hết hạn mức hoặc chưa cấu hình.
        String toolStatus = null;
        if (provider != null && toolChat != null) {
            if (capacity.tryAcquire()) {
                try {
                    var outcome = toolChat.run(provider, model, gemini, question, profile);
                    if (outcome.reply() != null) return outcome.reply();
                    toolStatus = outcome.status();
                } finally {
                    capacity.release();
                }
            } else toolStatus = "busy";
        }
        String fallbackStatus = provider == null ? (toolChat == null ? null : "not_configured") : toolStatus;

        // 2. Dự phòng theo luật (giữ nguyên hành vi cũ, đã có kiểm thử).
        if (GREETING.matcher(text).matches()) {
            return immediate("Chào bạn! Bạn đang tìm nhóm sản phẩm nào hoặc cần mình giải đáp điều gì?", List.of(), fallbackStatus);
        }
        if (text.matches(".*\\b(tra cuu don hang|kiem tra don hang)\\b.*")) {
            return immediate("Vào mục Tra cứu đơn hàng, chọn Tra cứu bằng mã rồi nhập mã đơn và số điện thoại đã đặt.", List.of(), fallbackStatus);
        }
        if (text.matches(".*\\b(nhan hang o cua hang|nhan hang tai cua hang|nhan tai cua hang)\\b.*")
                && !SHOPPING_REQUEST.matcher(text).find()) {
            return immediate("Bạn có thể chọn nhận tại cửa hàng khi đặt đơn. Hãy đến nhận sau khi đơn chuyển sang trạng thái Sẵn sàng nhận và có mã nhận hàng.", List.of(), fallbackStatus);
        }
        if (toolChat != null) {
            var storeReply = toolChat.storeLookup(question);
            if (storeReply != null) return withStatus(storeReply, fallbackStatus);
            var contextual = toolChat.contextualFallback(question, fallbackStatus, profile);
            if (contextual != null) return contextual;
        }

        var criteria = QueryInterpreter.interpret(text, Map.of(), Map.of(), Map.of());
        if (profile != null && SHOPPING_REQUEST.matcher(text).find()
                && text.matches(".*\\b(ho so da|lan da cua toi|da cua toi|da minh|da toi)\\b.*")
                && criteria.categories().isEmpty() && criteria.skins().isEmpty()
                && criteria.concerns().isEmpty() && criteria.minPrice() == null && criteria.maxPrice() == null) {
            var items = advisor.forSkinProfile(profile, question.storeId()).items();
            return new Reply(items.isEmpty() ? "Chưa tìm thấy sản phẩm khớp với hồ sơ da trong phạm vi đã chọn."
                    : "Đây là những sản phẩm có nhãn khớp với loại da và mối quan tâm trong hồ sơ của bạn.",
                    "catalog", items.stream().limit(AdvisorCatalogSearch.LIMIT).map(item -> item.product()).toList(), fallbackStatus);
        }

        // Store-specific follow-ups must not degrade into a general catalog suggestion.
        boolean stockRequest = text.matches(".*\\b(ton kho|con hang|hien co|dang co|co san|con san|cua hang ay|cua hang do|cua hang dang chon)\\b.*");
        if (stockRequest && question.storeId() == null && toolChat != null) {
            return new Reply("Bạn chọn cửa hàng trước để mình kiểm tra tình trạng hàng trong dữ liệu bản mẫu nhé.", "catalog", List.of(), toolStatus);
        }
        if (stockRequest && question.storeId() != null && toolChat != null) {
            // First try the current criteria; for elliptical follow-ups recover the last substantive user search.
            var match = search.findInStock(question.message(), question.storeId());
            if (match.items().isEmpty() && !match.explicitCriteria() && question.history() != null) {
                for (int i = question.history().size() - 1; i >= 0; i--) {
                    var turn = question.history().get(i);
                    if (!turn.role().equals("user")) continue;
                    var previous = search.findInStock(turn.content(), question.storeId());
                    if (previous.explicitCriteria() || !previous.items().isEmpty()) { match = previous; break; }
                }
            }
            if (!match.items().isEmpty()) return new Reply("Đây là các sản phẩm khớp tiêu chí và còn hàng tại cửa hàng đã chọn trong dữ liệu bản mẫu.", "catalog", match.items(), toolStatus);
            if (question.productId() != null && !match.explicitCriteria()) {
                var card = products.detail(question.productId(), question.storeId()).product();
                return new Reply("Đây là tình trạng hàng của sản phẩm đang xem tại cửa hàng đã chọn.", "catalog", List.of(card), toolStatus);
            }
            // A standalone request for the store's catalog may list actual in-stock items.
            if (!match.explicitCriteria() && (question.history() == null || question.history().stream().noneMatch(t -> t.role().equals("user")))
                    && text.matches(".*\\b(san pham hien co|san pham dang co|cua hang co gi|cua hang co nhung san pham)\\b.*")) {
                var available = toolChat.listStoreProducts(question.storeId());
                return new Reply(available.isEmpty() ? "Chưa tìm thấy sản phẩm còn hàng tại cửa hàng đã chọn."
                        : "Đây là một số sản phẩm đang còn hàng tại cửa hàng đã chọn trong dữ liệu bản mẫu.", "catalog", available, toolStatus);
            }
            return new Reply("Mình chưa tìm được sản phẩm còn hàng khớp tiêu chí. Bạn cho mình nhóm sản phẩm hoặc tên thương hiệu để kiểm tra nhé.", "catalog", List.of(), toolStatus);
        }
        var found = search.find(question.message(), question.storeId());
        List<ProductCard> cards = found.items();
        boolean informational = PRODUCT_INFO.matcher(text).find();
        boolean wantsProducts = EXPLICIT_PICK.matcher(text).find()
                || !informational && (SHOPPING_REQUEST.matcher(text).find() || !cards.isEmpty());
        if (wantsProducts && cards.isEmpty() && !found.explicitCriteria()
                && AdvisorCatalogSearch.isFollowUp(text) && question.history() != null) {
            for (int i = question.history().size() - 1; i >= 0; i--) {
                var turn = question.history().get(i);
                if (!turn.role().equals("user")) continue;
                cards = search.find(turn.content() + " " + text, question.storeId()).items();
                break;
            }
        }
        if (wantsProducts) {
            return immediate(cards.isEmpty()
                    ? (found.explicitCriteria()
                    ? "Mình chưa tìm thấy sản phẩm khớp các tiêu chí bạn hỏi. Bạn muốn giữ nguyên nhóm sản phẩm và mở rộng thương hiệu hoặc ngân sách không?"
                    : "Bạn muốn tìm nhóm sản phẩm nào? Cho mình thêm loại sản phẩm hoặc tên thương hiệu nhé.")
                    : "Đây là những sản phẩm khớp nhất trong danh mục Guardian. Bạn có thể mở từng sản phẩm để xem chi tiết.", cards);
        }

        var evidence = new LinkedHashMap<Long, ProductDetail>();
        for (var card : cards) evidence.put(card.id(), products.detail(card.id(), question.storeId()));
        if (evidence.isEmpty() && !found.explicitCriteria() && question.productId() != null
                && (informational || AdvisorCatalogSearch.isFollowUp(text))) {
            var current = products.detail(question.productId(), question.storeId());
            evidence.put(current.product().id(), current);
        }
        // Avoid another remote request after a provider failure; retain the local answer.
        if (profile != null && evidence.size() == 1 && text.matches(".*\\b(co hop da|phu hop voi da|co phu hop voi da)\\b.*")
                && criteria.skins().isEmpty()) {
            var product = evidence.values().iterator().next().product();
            boolean matches = product.skinTypes().stream().anyMatch(skin -> skin.code().equals(profile.skinType()));
            String fit = matches ? "Danh mục có nhãn trùng với loại da trong hồ sơ của bạn."
                    : "Danh mục chưa xác nhận sản phẩm phù hợp với loại da trong hồ sơ của bạn.";
            return new Reply(product.brand() + " " + product.name() + ". " + fit
                    + " Bạn có thể xem thành phần và hướng dẫn trên bao bì trước khi dùng.", "catalog", List.of(product), fallbackStatus);
        }
        if (toolStatus != null)
            return new Reply(localAnswer(question, evidence), "catalog", List.of(), toolStatus.equals("no_tool") ? null : toolStatus);
        var reply = complete(evidence.values().stream().map(this::facts).toList(), question.history(), question.message());
        return reply.text() == null
                ? new Reply(localAnswer(question, evidence), "catalog", List.of(), reply.status())
                : new Reply(reply.text(), "ai", List.of(), reply.status());
    }

    private Reply immediate(String text, List<ProductCard> cards) {
        return new Reply(text, "catalog", cards, null);
    }

    private Reply immediate(String text, List<ProductCard> cards, String status) {
        return new Reply(text, "catalog", cards, status);
    }

    private static Reply withStatus(Reply reply, String status) {
        return reply.providerStatus() != null || status == null ? reply
                : new Reply(reply.answer(), reply.source(), reply.products(), status, reply.suggestions());
    }

    public AiExplanation explain(RecommendResponse recommendation, Long storeId) {
        if (recommendation.items().isEmpty()) return null;
        if (provider == null) return new AiExplanation(null, "not_configured");
        List<String> context = recommendation.items().stream().map(item ->
                facts(products.detail(item.product().id(), storeId)) + " Lý do xếp hạng: " + item.reasons()
                        + ". Lưu ý: " + item.cautions()).toList();
        var reply = complete(context, null, "Nhu cầu đã chọn: " + recommendation.summary()
                + ". Giải thích ngắn vì sao những sản phẩm trong danh sách phù hợp với nhu cầu này; dùng tối đa 3 câu."
                + " Chỉ giải thích lựa chọn đã có, giữ nguyên thứ tự và không đề xuất sản phẩm mới.");
        return new AiExplanation(reply.text(), reply.status());
    }

    private Completion complete(List<String> evidence, List<Turn> history, String question) {
        if (provider == null) return new Completion(null, "not_configured");
        if (!capacity.tryAcquire()) return new Completion(null, "busy");
        try {
            var messages = new ArrayList<Map<String, String>>();
            messages.add(Map.of("role", "system", "content", INSTRUCTIONS + "\nDanh mục đã lọc:\n"
                    + String.join("\n", evidence)));
            if (history != null) {
                history.stream().skip(Math.max(0, history.size() - 4)).forEach(turn -> messages.add(Map.of(
                        "role", turn.role(), "content", turn.content().substring(0, Math.min(turn.content().length(), 1000)))));
            }
            messages.add(Map.of("role", "user", "content", question));

            var payload = new LinkedHashMap<String, Object>();
            payload.put("model", model);
            payload.put("messages", messages);
            payload.put("max_tokens", gemini ? 448 : 192);
            if (gemini) payload.put("reasoning_effort", "low");
            var response = provider.post().uri("/chat/completions").body(payload).retrieve().body(JsonNode.class);
            String answer = response == null ? "" : response.path("choices").path(0).path("message").path("content").asText("").strip();
            if (!answer.isBlank()) return new Completion(answer, "connected");
        } catch (RestClientResponseException error) {
            log.warn("Advisor provider {} returned HTTP {}", providerName, error.getStatusCode().value());
            int status = error.getStatusCode().value();
            if (status == 401 || status == 403) return new Completion(null, "auth_failed");
            if (status == 429) return new Completion(null, "rate_limited");
        } catch (RestClientException error) {
            log.warn("Advisor provider {} request failed ({})", providerName, error.getClass().getSimpleName());
        } finally {
            capacity.release();
        }
        return new Completion(null, "unavailable");
    }

    private String facts(ProductDetail detail) {
        var product = detail.product();
        return "%s %s %s (SKU %s): %s. Giá %dđ. Tồn kho: %s. Thành phần nổi bật: %s. Cách dùng: %s. Công dụng: %s."
                .formatted(product.brand(), product.name(), product.volumeLabel(), product.sku(), detail.description(),
                        product.price(), product.stock() == null ? "chưa chọn cửa hàng"
                                : product.stock().quantity() + " tại " + product.stock().storeName(),
                        detail.keyIngredients(), detail.usageGuide(), detail.benefits());
    }

    private String localAnswer(Question question, Map<Long, ProductDetail> matches) {
        String q = TextUtils.fold(question.message());
        if (q.contains("nhan hang") || q.contains("dat hang") || q.contains("thanh toan")) {
            return "Bạn có thể chọn giao tận nơi hoặc nhận tại cửa hàng. Sau khi đặt, vào Tra cứu đơn hàng để xem tiến độ. Đơn nhận tại cửa hàng sẽ hiện mã nhận khi sẵn sàng. Thanh toán online có bước xác nhận mô phỏng.";
        }
        if (matches.isEmpty()) {
            return "Bạn cho mình tên sản phẩm hoặc nhóm đang tìm, cùng khoảng giá nếu có nhé. Bạn cũng có thể chọn theo các câu hỏi gợi ý bên trên.";
        }
        if (matches.size() > 1)
            return "Bạn muốn hỏi cụ thể sản phẩm nào? Gửi tên và dung tích nếu có để mình tra đúng thông tin.";
        var detail = matches.values().iterator().next();
        var p = detail.product();
        String intro = p.brand() + " " + p.name() + ". ";
        if (q.contains("ton kho") || q.contains("con hang")) {
            return intro + (p.stock() == null ? "Chọn cửa hàng để xem số lượng còn." :
                    "Còn " + p.stock().quantity() + " tại " + p.stock().storeName() + ".");
        }
        if (q.contains("thanh phan")) return intro + (detail.keyIngredients() == null
                ? "Danh mục chưa có thành phần. Bạn có thể xem trên bao bì." : detail.keyIngredients());
        if (q.contains("cach dung") || q.contains("su dung")) return intro + (detail.usageGuide() == null
                ? "Xem hướng dẫn trên bao bì." : detail.usageGuide());
        return intro + "Giá " + TextUtils.money(p.price()) + " · "
                + (detail.benefits().isEmpty() ? "Xem thông tin trên trang sản phẩm." : String.join("; ", detail.benefits()));
    }
}
