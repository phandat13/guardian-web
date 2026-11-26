package com.guardian.web.catalog;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

@Entity
@Table(name = "skin_types")
@Getter @Setter @NoArgsConstructor
public class SkinType {
    @Id
    private String code;
    private String name;
    @Column(name = "sort_order")
    private int sortOrder;
}
