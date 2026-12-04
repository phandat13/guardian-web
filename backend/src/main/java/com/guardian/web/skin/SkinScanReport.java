package com.guardian.web.skin;

import com.guardian.web.common.ApiException;
import jakarta.validation.Valid;
import jakarta.validation.constraints.*;

import javax.imageio.ImageIO;
import javax.imageio.stream.MemoryCacheImageInputStream;
import java.awt.Color;
import java.awt.image.BufferedImage;
import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.util.Base64;
import java.util.List;
import java.util.Locale;
import java.util.Set;

public record SkinScanReport(Scores scores, List<Capture> captures, List<Observation> observations) {

    public enum Region { FACE, FOREHEAD, LEFT_CHEEK, RIGHT_CHEEK, NOSE, CHIN, MOLE, SCALP }
    public enum Lighting { STANDARD, POLARIZED, UV }
    public enum Contact { CONTACT, NON_CONTACT }
    public enum Feature { CLOSED_COMEDONES, INFLAMED_ACNE, WRINKLES, SCARS, MELASMA, FRECKLES, PIGMENT_SPOTS, VASCULAR_PATTERN, MOLE_FOLLOW_UP }

    public record Scores(@Min(0) @Max(100) Integer pores, @Min(0) @Max(100) Integer elasticity,
                         @Min(0) @Max(100) Integer sensitivity, @Min(0) @Max(100) Integer redness) {}

    public record Capture(Region region, Lighting lighting, Contact contact, boolean hasPhoto) {}
    public record CaptureInput(@NotNull Region region, @NotNull Lighting lighting, @NotNull Contact contact,
                               @Size(max = 1_400_000) String photoBase64) {}
    public record Observation(@NotNull Feature feature, @NotNull Region region, @Size(max = 160) String note) {}
    public record Input(@Valid Scores scores, @Size(max = 6) List<@NotNull @Valid CaptureInput> captures,
                        @Size(max = 12) List<@NotNull @Valid Observation> observations) {}

    static byte[] normalizePhoto(String base64) {
        try (var stream = new MemoryCacheImageInputStream(new ByteArrayInputStream(Base64.getDecoder().decode(base64)))) {
            var readers = ImageIO.getImageReaders(stream);
            if (!readers.hasNext()) throw invalidPhoto();
            var reader = readers.next();
            try {
                reader.setInput(stream, true, true);
                if (!Set.of("jpeg", "png").contains(reader.getFormatName().toLowerCase(Locale.ROOT))
                        || reader.getWidth(0) > 2400 || reader.getHeight(0) > 2400) throw invalidPhoto();
                var original = reader.read(0);
                var image = new BufferedImage(original.getWidth(), original.getHeight(), BufferedImage.TYPE_INT_RGB);
                var graphics = image.createGraphics();
                try { graphics.drawImage(original, 0, 0, Color.WHITE, null); }
                finally { graphics.dispose(); }
                var output = new ByteArrayOutputStream();
                ImageIO.write(image, "jpeg", output);
                return output.toByteArray();
            } finally {
                reader.dispose();
            }
        } catch (IOException | IllegalArgumentException e) {
            throw invalidPhoto();
        }
    }

    private static ApiException invalidPhoto() {
        return ApiException.badRequest("INVALID_SCAN_PHOTO", "Ảnh soi da phải là JPEG hoặc PNG hợp lệ, tối đa 2400 × 2400 px.");
    }
}
