package com.guardian.web.advisor;

import com.guardian.web.advisor.AdvisorDtos.*;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/advisor")
@RequiredArgsConstructor
public class AdvisorController {

    private final AdvisorService advisorService;

    private final AdvisorChatService chatService;

    @PostMapping("/chat")
    public AdvisorChatService.Reply chat(@Valid @RequestBody AdvisorChatService.Question question) {
        return chatService.ask(question);
    }

    @PostMapping("/recommend")
    public RecommendResponse recommend(@Valid @RequestBody RecommendRequest req) {
        return advisorService.recommend(req);
    }

    @PostMapping("/compare")
    public CompareResponse compare(@Valid @RequestBody CompareRequest req) {
        return advisorService.compare(req);
    }
}
