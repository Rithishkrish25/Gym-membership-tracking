package com.code2career.gym.model;

import java.time.LocalDate;
import java.time.temporal.ChronoUnit;

/**
 * One equipment item (equipment table). Status is WORKING or
 * MAINTENANCE. Maintenance is due when the last service was more
 * than 90 days ago, whatever the status says.
 */
public class Equipment {
    private Long id;
    private String name;
    private String zone;
    private int quantity;
    private String status;
    private LocalDate lastServiceDate;

    public Equipment() { }

    public Long getId() { return id; }
    public void setId(Long id) { this.id = id; }
    public String getName() { return name; }
    public void setName(String name) { this.name = name; }
    public String getZone() { return zone; }
    public void setZone(String zone) { this.zone = zone; }
    public int getQuantity() { return quantity; }
    public void setQuantity(int quantity) { this.quantity = quantity; }
    public String getStatus() { return status; }
    public void setStatus(String status) { this.status = status; }
    public LocalDate getLastServiceDate() { return lastServiceDate; }
    public void setLastServiceDate(LocalDate lastServiceDate) {
        this.lastServiceDate = lastServiceDate;
    }

    public boolean isWorking() { return "WORKING".equals(status); }

    /** Days since the last service, counted from today. */
    public long getDaysSinceService() {
        if (lastServiceDate == null) return 0;
        return ChronoUnit.DAYS.between(lastServiceDate, LocalDate.now());
    }

    /** True when the last service was more than 90 days ago. */
    public boolean isMaintenanceDue() { return getDaysSinceService() > 90; }

    /** Header photo for the equipment page (single image, used once). */
    public String getImage() { return "/images/gym-equipment.jpg"; }
}
