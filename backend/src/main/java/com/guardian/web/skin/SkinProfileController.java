package com.guardian.web.skin;

import com.guardian.web.advisor.AdvisorDtos.Recommendation;
import com.guardian.web.advisor.AdvisorService;
import com.guardian.web.auth.CurrentCustomer;
import com.guardian.web.auth.Customer;
import com.guardian.web.skin.SkinProfileService.*;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotNull;
import lombok.RequiredArgsConstructor;
import org.springframework.http.CacheControl;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.time.Instant;
import java.util.List;

@RestController
@RequestMapping("/api/skin-profile")
@RequiredArgsConstructor
public class SkinProfileController {

    private final SkinProfileService profiles;
    private final AdvisorService advisor;

    public record View(Profile profile, boolean demoAvailable, boolean scannerAvailable) {}
    public record Preference(@NotNull Instant measuredAt, @NotNull Boolean enabled) {}

    @GetMapping
    public ResponseEntity<View> get(@CurrentCustomer Customer customer) {
        return privateResponse(new View(profiles.find(customer.getId()).orElse(null),
                profiles.demoEnabled(), profiles.scannerEnabled()));
    }

    @PostMapping("/pairing")
    public ResponseEntity<Pairing> pair(@CurrentCustomer Customer customer) {
        return privateResponse(profiles.pair(customer.getId()));
    }

    @PostMapping("/scans")
    public ResponseEntity<Void> receive(@RequestHeader(value = "X-Guardian-Scanner-Key", required = false) String key,
                                        @Valid @RequestBody Scan scan) {
        profiles.receive(key, scan);
        return ResponseEntity.noContent().build();
    }

    @PostMapping("/demo")
    public ResponseEntity<Profile> demo(@CurrentCustomer Customer customer, @Valid @RequestBody Demo demo) {
        return privateResponse(profiles.demo(customer.getId(), demo));
    }

    @GetMapping("/photos/{index}")
    public ResponseEntity<byte[]> photo(@CurrentCustomer Customer customer, @PathVariable int index,
                                        @RequestParam Instant measuredAt) {
        return ResponseEntity.ok().cacheControl(CacheControl.noStore()).contentType(MediaType.IMAGE_JPEG)
                .header("X-Content-Type-Options", "nosniff").body(profiles.photo(customer.getId(), index, measuredAt));
    }

    @PatchMapping("/personalization")
    public ResponseEntity<Void> preference(@CurrentCustomer Customer customer, @Valid @RequestBody Preference preference) {
        profiles.setPersonalization(customer.getId(), preference.measuredAt(), preference.enabled());
        return ResponseEntity.noContent().build();
    }

    @DeleteMapping
    public ResponseEntity<Void> delete(@CurrentCustomer Customer customer) {
        profiles.delete(customer.getId());
        return ResponseEntity.noContent().build();
    }

    @GetMapping("/recommendations")
    public ResponseEntity<List<Recommendation>> recommendations(@CurrentCustomer Customer customer, @RequestParam(required = false) Long storeId) {
        var items = profiles.find(customer.getId()).filter(Profile::personalizationEnabled)
                .map(profile -> advisor.forSkinProfile(profile, storeId).items()).orElse(List.<Recommendation>of());
        return privateResponse(items);
    }

    private static <T> ResponseEntity<T> privateResponse(T body) {
        return ResponseEntity.ok().cacheControl(CacheControl.noStore()).body(body);
    }
}
