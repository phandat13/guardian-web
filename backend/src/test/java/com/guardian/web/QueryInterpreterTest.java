package com.guardian.web;

import com.guardian.web.catalog.QueryInterpreter;
import org.junit.jupiter.api.Test;

import java.util.List;
import java.util.Map;
import java.util.Set;

import static org.junit.jupiter.api.Assertions.*;

class QueryInterpreterTest {

    private static final Map<String, String> SKIN = Map.of("OILY", "Dầu", "SENSITIVE", "Nhạy cảm", "COMBINATION", "Hỗn hợp", "DRY", "Khô", "NORMAL", "Thường");
    private static final Map<String, String> CONCERN = Map.of("ACNE_PRONE", "Dễ nổi mụn", "IRRITATION", "Dễ kích ứng",
            "POST_ACNE_MARK", "Thâm sau mụn", "EXCESS_OIL", "Dầu thừa", "TIGHT_DRY", "Khô căng", "ROUGH_TEXTURE", "Bề mặt sần");
    private static final Map<String, String> CAT = Map.of("SUNSCREEN", "Chống nắng", "CLEANSER", "Làm sạch", "SERUM", "Serum",
            "MOISTURIZER", "Dưỡng ẩm", "BODY", "Cơ thể");

    @Test
    void naturalSentenceBecomesFilters() {
        var r = QueryInterpreter.interpret("kem chống nắng cho da dầu dưới 400k", SKIN, CONCERN, CAT);
        assertEquals(Set.of("SUNSCREEN"), r.categories());
        assertEquals(Set.of("OILY"), r.skins());
        assertEquals(400_000, r.maxPrice());
        assertTrue(r.terms().isEmpty());
    }

    @Test
    void priceRangeAndLongestPhraseFirst() {
        var r = QueryInterpreter.interpret("serum mờ thâm 300 - 500k", SKIN, CONCERN, CAT);
        assertEquals(300_000, r.minPrice());
        assertEquals(500_000, r.maxPrice());
        assertEquals(Set.of("POST_ACNE_MARK"), r.concerns()); // không bị hiểu thành "mụn"
    }

    @Test
    void brandAndVolumeStayAsKeywords() {
        var r = QueryInterpreter.interpret("Cetaphil 125ml", SKIN, CONCERN, CAT);
        assertEquals(List.of("cetaphil", "125ml"), r.terms());
        assertNull(r.minPrice());
    }
}
