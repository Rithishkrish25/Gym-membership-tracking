package com.code2career.gym.service;

import com.code2career.gym.model.Equipment;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.core.RowMapper;
import org.springframework.stereotype.Service;

import java.sql.Date;
import java.time.LocalDate;
import java.util.List;

/**
 * Equipment tracker (equipment table). Status flips between WORKING
 * and MAINTENANCE; marking an item WORKING again also records today
 * as its service date, because it was serviced to come back in use.
 * Maintenance is due when the last service was over 90 days ago.
 */
@Service
public class EquipmentService {

    private final JdbcTemplate jdbc;

    public EquipmentService(JdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    private final RowMapper<Equipment> equipmentMapper = (rs, rowNum) -> {
        Equipment e = new Equipment();
        e.setId(rs.getLong("id"));
        e.setName(rs.getString("name"));
        e.setZone(rs.getString("zone"));
        e.setQuantity(rs.getInt("quantity"));
        e.setStatus(rs.getString("status"));
        e.setLastServiceDate(rs.getDate("last_service_date").toLocalDate());
        return e;
    };

    /** All equipment, zone by zone. */
    public List<Equipment> getAllEquipment() {
        return jdbc.query(
                "SELECT * FROM equipment ORDER BY zone, name", equipmentMapper);
    }

    public Equipment getEquipmentById(Long id) {
        List<Equipment> list = jdbc.query(
                "SELECT * FROM equipment WHERE id = ?", equipmentMapper, id);
        if (list.isEmpty())
            throw new IllegalArgumentException("Equipment not found.");
        return list.get(0);
    }

    /**
     * Flip WORKING &lt;-&gt; MAINTENANCE. Back to WORKING also sets
     * last_service_date to today. Returns the new status.
     */
    public String toggleStatus(Long id, LocalDate today) {
        Equipment equipment = getEquipmentById(id);
        if (equipment.isWorking()) {
            jdbc.update("UPDATE equipment SET status = 'MAINTENANCE' "
                    + "WHERE id = ?", id);
            return "MAINTENANCE";
        }
        jdbc.update("UPDATE equipment SET status = 'WORKING', "
                        + "last_service_date = ? WHERE id = ?",
                Date.valueOf(today), id);
        return "WORKING";
    }

    /** How many items are past the 90-day service mark. */
    public long countMaintenanceDue(LocalDate today) {
        Long n = jdbc.queryForObject(
                "SELECT COUNT(*) FROM equipment WHERE last_service_date < ?",
                Long.class, Date.valueOf(today.minusDays(90)));
        return n == null ? 0 : n;
    }
}
