package com.guardian.web.advisor;

import com.guardian.web.advisor.AdvisorDtos.*;
import com.guardian.web.auth.CurrentCustomer;
import com.guardian.web.auth.Customer;
import com.guardian.web.skin.SkinProfileService;
import com.guardian.web.skin.SkinProfileService.Profile;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/advisor")
@RequiredArgsConstructor
public class AdvisorController {

    private final AdvisorService advisorService;

    private final AdvisorChatService chatService;

    private final SkinProfileService profiles;

    @GetMapping("/status")
    public AdvisorChatService.ProviderStatus status() {
        return chatService.status();
    }

    @PostMapping("/chat")
    public AdvisorChatService.Reply chat(@Valid @RequestBody AdvisorChatService.Question question,
                                         @CurrentCustomer(required = false) Customer customer) {
        var profile = profiles.find(customer == null ? null : customer.getId()).filter(Profile::personalizationEnabled);
        return chatService.ask(question, profile.orElse(null));
    }

    @PostMapping("/recommend")
    public RecommendResponse recommend(@Valid @RequestBody RecommendRequest req,
                                       @RequestParam(defaultValue = "false") boolean explain) {
        var result = advisorService.recommend(req);
        if (!explain) return result;
        return new RecommendResponse(result.summary(), result.items(), result.notes(), chatService.explain(result, req.storeId()));
    }

    @PostMapping("/compare")
    public CompareResponse compare(@Valid @RequestBody CompareRequest req) {
        return advisorService.compare(req);
    }
}
