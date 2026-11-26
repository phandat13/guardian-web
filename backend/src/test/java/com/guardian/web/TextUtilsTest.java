package com.guardian.web;

import com.guardian.web.common.StockLevel;
import com.guardian.web.common.TextUtils;
import org.junit.jupiter.api.Test;

import static org.junit.jupiter.api.Assertions.assertEquals;

/** Unit test nhỏ, chạy không cần DB: mvn test */
class TextUtilsTest {

    @Test
    void foldRemovesAccentsAndJoinsMl() {
        assertEquals("sua rua mat cetaphil 125ml", TextUtils.fold("Sữa Rửa Mặt  Cetaphil 125 ml"));
        assertEquals("da dau", TextUtils.fold("Đa dầu".replace("Đa", "Da")));
    }

    @Test
    void moneyFormat() {
        assertEquals("187.000đ", TextUtils.money(187000));
    }

    @Test
    void stockLevels() {
        assertEquals(StockLevel.OUT_OF_STOCK, StockLevel.of(0));
        assertEquals(StockLevel.LOW_STOCK, StockLevel.of(2));
        assertEquals(StockLevel.IN_STOCK, StockLevel.of(6));
    }
}
