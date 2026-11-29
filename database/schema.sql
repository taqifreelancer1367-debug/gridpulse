CREATE DATABASE IF NOT EXISTS gridpulse_db;
USE gridpulse_db;
CREATE TABLE Roles (
    role_id INT AUTO_INCREMENT PRIMARY KEY,
    role_name VARCHAR(50) NOT NULL UNIQUE,
    permissions_scope TEXT NOT NULL
);

CREATE TABLE Users (
    user_id INT AUTO_INCREMENT PRIMARY KEY,
    role_id INT NOT NULL,
    full_name VARCHAR(100) NOT NULL,
    email VARCHAR(120) NOT NULL UNIQUE,
    phone VARCHAR(25) NOT NULL UNIQUE,
    password_hash VARCHAR(255) NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_users_role FOREIGN KEY (role_id) REFERENCES Roles(role_id)
);
INSERT INTO Roles (role_name, permissions_scope) VALUES
('Admin', 'Manage stations, dynamic tariffs, technicians, revenue analytics, and audit logs'),
('Technician', 'Monitor assigned chargers, resolve maintenance tickets, and manage local load'),
('Driver', 'Manage vehicles, top up wallet, book charging slots, start/stop sessions, view invoices');

INSERT INTO Users (role_id, full_name, email, phone, password_hash) VALUES
(1, 'M. Taqi Saud', 'taqi.admin@gridpulse.pk', '03000000001', 'hashed_pass_1'),
(3, 'Rana Muhammad Mohid Kamran', 'mohid.driver@gridpulse.pk', '03000000002', 'hashed_pass_2');
SELECT * FROM Roles;
SELECT * FROM Users;