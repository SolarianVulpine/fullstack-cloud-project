CREATE TABLE IF NOT EXISTS sample_data (
  id SERIAL PRIMARY KEY,
  name VARCHAR(100) NOT NULL,
  description TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

INSERT INTO sample_data (name, description)
VALUES
  ('First Item', 'Initial sample record from RDS PostgreSQL'),
  ('Second Item', 'Second test row for /api/data'),
  ('Third Item', 'Third sample entry');