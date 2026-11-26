package com.guardian.web.catalog;

import com.guardian.web.catalog.CatalogDtos.*;
import com.guardian.web.common.StockLevel;

import java.util.Comparator;
import java.util.List;

public final class CatalogMapper {
    private CatalogMapper() {}

    public static ProductCard toCard(Product p, StockInfo stock) {
        List<Option> skins = p.getSkinTypes().stream()
                .sorted(Comparator.comparingInt(SkinType::getSortOrder))
                .map(s -> new Option(s.getCode(), s.getName())).toList();
        List<Option> concerns = p.getConcerns().stream()
                .sorted(Comparator.comparingInt(Concern::getSortOrder))
                .map(c -> new Option(c.getCode(), c.getName())).toList();
        return new ProductCard(p.getId(), p.getSku(), p.getBrand(), p.getName(), p.getProductType(),
                p.getCategory().name(), p.getVolumeMl(), p.getVolumeLabel(), p.getPrice(),
                p.getImageUrl(), p.getTint(), skins, concerns, stock);
    }

    public static StockInfo stock(Store s, int quantity) {
        StockLevel level = StockLevel.of(quantity);
        return new StockInfo(s.getId(), s.getName(), s.getArea(), level.name(), level.getLabel(), quantity > 0);
    }

    public static StoreDto toStore(Store s) {
        return new StoreDto(s.getId(), s.getCode(), s.getName(), s.getArea(), s.getAddress(), s.getOpenHours());
    }
}
