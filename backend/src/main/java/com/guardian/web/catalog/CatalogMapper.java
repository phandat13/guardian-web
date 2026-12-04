package com.guardian.web.catalog;

import com.guardian.web.catalog.CatalogDtos.*;
import com.guardian.web.common.Geo;
import com.guardian.web.common.StockLevel;

import java.util.Comparator;
import java.util.List;

public final class CatalogMapper {
    private CatalogMapper() {}

    public static ProductCard toCard(Product p, StockInfo stock, double rating, long ratingCount, boolean hasGift) {
        List<Option> skins = p.getSkinTypes().stream()
                .sorted(Comparator.comparingInt(SkinType::getSortOrder))
                .map(s -> new Option(s.getCode(), s.getName())).toList();
        List<Option> concerns = p.getConcerns().stream()
                .sorted(Comparator.comparingInt(Concern::getSortOrder))
                .map(c -> new Option(c.getCode(), c.getName())).toList();
        return new ProductCard(p.getId(), p.getSku(), p.getBrand(), p.getName(), p.getProductType(),
                p.getCategory().name(), p.getCategory().getDepartment().name(), p.getVolumeMl(), p.getVolumeLabel(), p.hasLiquidVolume(),
                p.getPrice(), p.getOriginalPrice(), p.discountPercent(), p.getMemberPrice(),
                rating, ratingCount, p.isExclusive(), hasGift,
                p.getImageUrl(), p.getTint(), skins, concerns, stock);
    }

    public static StockInfo stock(Store s, int quantity) {
        return stock(s, quantity, null, null);
    }

    public static StockInfo stock(Store s, int quantity, Double lat, Double lng) {
        StockLevel level = StockLevel.of(quantity);
        return new StockInfo(s.getId(), s.getName(), s.getArea(), level.name(), level.getLabel(), quantity > 0,
                s.getAddress(), s.getCity(), s.getDistrict(), Geo.distanceKm(lat, lng, s.getLatitude(), s.getLongitude()), quantity);
    }

    public static StoreDto toStore(Store s) {
        return toStore(s, null, null);
    }

    public static StoreDto toStore(Store s, Double lat, Double lng) {
        return new StoreDto(s.getId(), s.getCode(), s.getName(), s.getArea(), s.getAddress(), s.getOpenHours(),
                s.getCity(), s.getDistrict(), s.getLatitude(), s.getLongitude(),
                Geo.distanceKm(lat, lng, s.getLatitude(), s.getLongitude()));
    }
}
