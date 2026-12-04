-- ====================================================================================================
--                         TABELAS DO BANCO DE TESTE DOS ROTEIROS (ADR 003)
-- ====================================================================================================
-- Pode rodar mais de uma vez: o que já existe não é recriado nem apagado.

CREATE EXTENSION IF NOT EXISTS postgis;                                  -- tipo geography e as contas com posições

-- ----------------------------------------------------------------------------------------------------
--                                    OBRAS DO ACERVO
-- ----------------------------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS artworks (
  id integer PRIMARY KEY,                                                -- ID da obra no site
  title text,                                                            -- título
  address text,                                                          -- endereço, que mostra as obras em depósito
  location geography(Point, 4326),                                       -- longitude e latitude, vazio se a coordenada é inválida
  source_status text,                                                    -- Status original, sem mudanças
  route_eligible boolean NOT NULL,                                       -- se a obra pode entrar num novo roteiro
  block_reasons text,                                                    -- motivos do bloqueio, separados por "; "
  CONSTRAINT eligible_needs_location CHECK (NOT route_eligible OR location IS NOT NULL)   -- sem posição não entra em roteiro
);

-- ----------------------------------------------------------------------------------------------------
--                                       ROTEIROS
-- ----------------------------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS routes (
  id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,                   -- número do roteiro, dado pelo banco
  name text NOT NULL,                                                    -- nome
  order_method text NOT NULL CONSTRAINT known_order_method CHECK (order_method IN ('manual', 'unordered'))   -- roteiro manual ou sem ordem
);

-- ----------------------------------------------------------------------------------------------------
--                                  OBRAS DE CADA ROTEIRO
-- ----------------------------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS route_artworks (
  route_id integer NOT NULL REFERENCES routes (id),                      -- o roteiro precisa existir
  artwork_id integer NOT NULL REFERENCES artworks (id),                  -- a obra precisa existir
  position integer CONSTRAINT position_from_one CHECK (position >= 1),   -- ordem no roteiro manual, vazia no sem ordem
  PRIMARY KEY (route_id, artwork_id),                                    -- a mesma obra não aparece duas vezes no roteiro
  CONSTRAINT one_artwork_per_position UNIQUE (route_id, position)        -- duas obras não ocupam a mesma posição (vazias não contam)
);
