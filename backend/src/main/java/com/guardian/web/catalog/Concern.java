package com.guardian.web.catalog;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

@Entity
@Table(name = "concerns")
@Getter @Setter @NoArgsConstructor
public class Concern {
    @Id
    private String code;
    private String name;
    @Column(name = "sort_order")
    private int sortOrder;
}
