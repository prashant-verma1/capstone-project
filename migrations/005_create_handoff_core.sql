CREATE TABLE IF NOT EXISTS shops (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name VARCHAR(150) NOT NULL,
    timezone VARCHAR(80) NOT NULL DEFAULT 'UTC',
    owner_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    created_at TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE UNIQUE INDEX IF NOT EXISTS shops_owner_id_unique ON shops(owner_id);

CREATE TABLE IF NOT EXISTS shop_memberships (
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    shop_id UUID NOT NULL REFERENCES shops(id) ON DELETE CASCADE,
    role VARCHAR(20) NOT NULL DEFAULT 'TECHNICIAN' CHECK (role IN ('TECHNICIAN', 'ADMIN')),
    active BOOLEAN NOT NULL DEFAULT TRUE,
    PRIMARY KEY (user_id, shop_id)
);

CREATE TABLE IF NOT EXISTS repair_jobs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    shop_id UUID NOT NULL REFERENCES shops(id) ON DELETE CASCADE,
    job_number VARCHAR(50) NOT NULL,
    device_label VARCHAR(150) NOT NULL,
    status VARCHAR(30) NOT NULL DEFAULT 'IN_REPAIR'
        CHECK (status IN ('IN_REPAIR', 'AWAITING_PARTS', 'READY_FOR_PICKUP', 'CLOSED')),
    version INTEGER NOT NULL DEFAULT 1,
    created_at TIMESTAMP NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMP NOT NULL DEFAULT NOW(),
    UNIQUE (shop_id, job_number)
);

CREATE TABLE IF NOT EXISTS handoff_notes (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    job_id UUID NOT NULL REFERENCES repair_jobs(id) ON DELETE CASCADE,
    author_id UUID NOT NULL REFERENCES users(id),
    client_note_id UUID NOT NULL,
    body TEXT NOT NULL,
    authored_at TIMESTAMP NOT NULL DEFAULT NOW(),
    created_at TIMESTAMP NOT NULL DEFAULT NOW(),
    UNIQUE (author_id, client_note_id)
);

CREATE TABLE IF NOT EXISTS handoff_tasks (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    job_id UUID NOT NULL REFERENCES repair_jobs(id) ON DELETE CASCADE,
    source_note_id UUID REFERENCES handoff_notes(id) ON DELETE SET NULL,
    assignee_id UUID REFERENCES users(id),
    title VARCHAR(200) NOT NULL,
    timing TEXT,
    timing_kind VARCHAR(30) NOT NULL DEFAULT 'UNSPECIFIED'
        CHECK (timing_kind IN ('UNSPECIFIED', 'NOT_BEFORE', 'NOT_AFTER', 'CONDITION')),
    status VARCHAR(20) NOT NULL DEFAULT 'OPEN'
        CHECK (status IN ('OPEN', 'IN_PROGRESS', 'COMPLETED', 'CANCELLED')),
    version INTEGER NOT NULL DEFAULT 1,
    created_by UUID NOT NULL REFERENCES users(id),
    created_at TIMESTAMP NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS handoff_task_events (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    task_id UUID NOT NULL REFERENCES handoff_tasks(id) ON DELETE CASCADE,
    actor_id UUID NOT NULL REFERENCES users(id),
    event_type VARCHAR(30) NOT NULL,
    details TEXT,
    created_at TIMESTAMP NOT NULL DEFAULT NOW()
);
