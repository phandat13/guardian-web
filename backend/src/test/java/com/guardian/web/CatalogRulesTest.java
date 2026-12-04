package com.guardian.web;

import com.guardian.web.catalog.Department;
import com.guardian.web.catalog.Product;
import com.guardian.web.catalog.ProductCategory;
import com.guardian.web.common.Geo;
import org.junit.jupiter.api.Test;

import static org.junit.jupiter.api.Assertions.*;

/** Quy tắc giá, ngành hàng và khoảng cách - chạy không cần DB. */
class CatalogRulesTest {

    @Test
    void discountAndMemberPrice() {
        Product p = new Product();
        p.setPrice(420_000);
        p.setOriginalPrice(717_000);
        p.setMemberPrice(399_000);
        assertEquals(41, p.discountPercent());
        assertEquals(420_000, p.priceFor(false));
        assertEquals(399_000, p.priceFor(true));

        p.setOriginalPrice(null);
        p.setMemberPrice(null);
        assertEquals(0, p.discountPercent());
        assertEquals(420_000, p.priceFor(true));
    }

    @Test
    void tonerAndRemoverBelongToFaceCare() {
        assertEquals(Department.FACE, ProductCategory.TONER.getDepartment());
        assertEquals(Department.FACE, ProductCategory.MAKEUP_REMOVER.getDepartment());
    }

    @Test
    void distanceNeedsBothPoints() {
        assertNull(Geo.distanceKm(null, null, 10.77, 106.70));
        assertEquals(0.0, Geo.distanceKm(10.77, 106.70, 10.77, 106.70));
        assertTrue(Geo.distanceKm(10.7721, 106.6983, 21.0250, 105.8550) > 1000);
    }
}
