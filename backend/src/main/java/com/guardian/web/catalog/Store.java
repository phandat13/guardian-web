package com.guardian.web.catalog;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

@Entity
@Table(name = "stores")
@Getter @Setter @NoArgsConstructor
public class Store {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    private String code;
    private String name;
    private String area;
    private String address;
    @Column(name = "open_hours")
    private String openHours;
    private String city;
    private String district;
    private Double latitude;
    private Double longitude;
}
