/**
 * Lightweight PGlite-backed Supabase-compatible query adapter for local testing
 * and zero-setup local dev mode. Executes real PostgreSQL SQL against the exact
 * Supabase migration schema (001_initial_schema.sql).
 */

const SAFE_IDENT_RE = /^[a-zA-Z_][a-zA-Z0-9_]*$/;

function safeIdent(name) {
  if (!SAFE_IDENT_RE.test(name)) {
    throw new Error(`Unsafe SQL identifier: ${name}`);
  }
  return `"${name}"`;
}

function parseOrExpression(expr, params) {
  // Supports PostgREST-style OR strings like: "reported_count.gt.0,is_suspended.eq.true"
  // or "name.ilike.%foo%,email.ilike.%foo%"
  const parts = String(expr)
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);

  const clauses = [];
  for (const part of parts) {
    const firstDot = part.indexOf('.');
    const secondDot = part.indexOf('.', firstDot + 1);
    if (firstDot <= 0 || secondDot <= firstDot) continue;

    const col = part.slice(0, firstDot);
    const op = part.slice(firstDot + 1, secondDot);
    const rawVal = part.slice(secondDot + 1);
    const ident = safeIdent(col);

    if (op === 'eq') {
      params.push(rawVal === 'true' ? true : rawVal === 'false' ? false : rawVal);
      clauses.push(`${ident} = $${params.length}`);
    } else if (op === 'gt') {
      params.push(Number.isNaN(Number(rawVal)) ? rawVal : Number(rawVal));
      clauses.push(`${ident} > $${params.length}`);
    } else if (op === 'gte') {
      params.push(Number.isNaN(Number(rawVal)) ? rawVal : Number(rawVal));
      clauses.push(`${ident} >= $${params.length}`);
    } else if (op === 'ilike') {
      params.push(rawVal.replace(/\*/g, '%'));
      clauses.push(`${ident} ILIKE $${params.length}`);
    }
  }
  return clauses.length ? `(${clauses.join(' OR ')})` : 'TRUE';
}

class PgliteQueryBuilder {
  constructor(pglite, table) {
    this.pglite = pglite;
    this.table = table;
    this._action = 'select';
    this._columns = '*';
    this._selectOpts = {};
    this._payload = null;
    this._upsertConflict = null;
    this._filters = [];
    this._orders = [];
    this._limitVal = null;
    this._singleMode = null; // 'single' | 'maybeSingle'
    this._returning = false;
  }

  select(columns = '*', opts = {}) {
    if (this._action === 'insert' || this._action === 'update' || this._action === 'upsert') {
      this._returning = true;
      this._columns = columns;
    } else {
      this._action = 'select';
      this._columns = columns;
      this._selectOpts = opts || {};
    }
    return this;
  }

  insert(payload) {
    this._action = 'insert';
    this._payload = payload;
    return this;
  }

  update(payload) {
    this._action = 'update';
    this._payload = payload;
    return this;
  }

  upsert(payload, opts = {}) {
    this._action = 'upsert';
    this._payload = payload;
    this._upsertConflict = opts.onConflict || null;
    return this;
  }

  delete() {
    this._action = 'delete';
    return this;
  }

  eq(col, val) {
    this._filters.push({ type: 'eq', col, val });
    return this;
  }

  neq(col, val) {
    this._filters.push({ type: 'neq', col, val });
    return this;
  }

  gt(col, val) {
    this._filters.push({ type: 'gt', col, val });
    return this;
  }

  gte(col, val) {
    this._filters.push({ type: 'gte', col, val });
    return this;
  }

  lt(col, val) {
    this._filters.push({ type: 'lt', col, val });
    return this;
  }

  in(col, values) {
    this._filters.push({ type: 'in', col, val: Array.isArray(values) ? values : [] });
    return this;
  }

  ilike(col, pattern) {
    this._filters.push({ type: 'ilike', col, val: pattern });
    return this;
  }

  or(expr) {
    this._filters.push({ type: 'or', expr });
    return this;
  }

  order(col, opts = {}) {
    this._orders.push({ col, ascending: opts.ascending !== false });
    return this;
  }

  limit(n) {
    this._limitVal = Number(n);
    return this;
  }

  single() {
    this._singleMode = 'single';
    return this;
  }

  maybeSingle() {
    this._singleMode = 'maybeSingle';
    return this;
  }

  _buildWhere(params) {
    if (!this._filters.length) return '';
    const parts = [];
    for (const f of this._filters) {
      if (f.type === 'or') {
        parts.push(parseOrExpression(f.expr, params));
        continue;
      }
      const ident = safeIdent(f.col);
      if (f.type === 'eq') {
        if (f.val === null) {
          parts.push(`${ident} IS NULL`);
        } else {
          params.push(f.val);
          parts.push(`${ident} = $${params.length}`);
        }
      } else if (f.type === 'neq') {
        if (f.val === null) {
          parts.push(`${ident} IS NOT NULL`);
        } else {
          params.push(f.val);
          parts.push(`${ident} <> $${params.length}`);
        }
      } else if (f.type === 'gt') {
        params.push(f.val);
        parts.push(`${ident} > $${params.length}`);
      } else if (f.type === 'gte') {
        params.push(f.val);
        parts.push(`${ident} >= $${params.length}`);
      } else if (f.type === 'lt') {
        params.push(f.val);
        parts.push(`${ident} < $${params.length}`);
      } else if (f.type === 'ilike') {
        params.push(String(f.val).replace(/\*/g, '%'));
        parts.push(`${ident} ILIKE $${params.length}`);
      } else if (f.type === 'in') {
        if (!f.val.length) {
          parts.push('FALSE');
        } else {
          const placeholders = f.val.map((v) => {
            params.push(v);
            return `$${params.length}`;
          });
          parts.push(`${ident} IN (${placeholders.join(', ')})`);
        }
      }
    }
    return parts.length ? `WHERE ${parts.join(' AND ')}` : '';
  }

  _normalizeParam(val) {
    if (val instanceof Date) return val.toISOString();
    if (Array.isArray(val) || (val !== null && typeof val === 'object')) {
      return JSON.stringify(val);
    }
    return val;
  }

  async _execute() {
    try {
      const tableIdent = `public.${safeIdent(this.table)}`;
      const params = [];

      if (this._action === 'select') {
        const whereSql = this._buildWhere(params);
        if (this._selectOpts.head && this._selectOpts.count === 'exact') {
          const sql = `SELECT COUNT(*)::int AS cnt FROM ${tableIdent} ${whereSql}`;
          const res = await this.pglite.query(sql, params);
          return { data: null, count: res.rows[0]?.cnt ?? 0, error: null };
        }

        const cols =
          this._columns === '*'
            ? '*'
            : this._columns
                .split(',')
                .map((c) => safeIdent(c.trim()))
                .join(', ');

        const orderSql = this._orders.length
          ? `ORDER BY ${this._orders
              .map((o) => `${safeIdent(o.col)} ${o.ascending ? 'ASC' : 'DESC'}`)
              .join(', ')}`
          : '';
        const limitSql = this._limitVal ? `LIMIT ${this._limitVal}` : '';
        const sql = `SELECT ${cols} FROM ${tableIdent} ${whereSql} ${orderSql} ${limitSql}`;
        const res = await this.pglite.query(sql, params);

        if (this._singleMode === 'single') {
          if (res.rows.length !== 1) {
            return {
              data: null,
              error: {
                code: res.rows.length === 0 ? 'PGRST116' : 'PGRST117',
                message: 'Expected a single row',
              },
            };
          }
          return { data: res.rows[0], error: null };
        }
        if (this._singleMode === 'maybeSingle') {
          return { data: res.rows[0] || null, error: null };
        }
        return { data: res.rows, count: res.rows.length, error: null };
      }

      if (this._action === 'insert' || this._action === 'upsert') {
        const rows = Array.isArray(this._payload) ? this._payload : [this._payload];
        if (!rows.length) return { data: [], error: null };

        const keys = Array.from(
          new Set(rows.flatMap((r) => Object.keys(r).filter((k) => r[k] !== undefined)))
        );
        const colsSql = keys.map((k) => safeIdent(k)).join(', ');
        const valueClauses = rows.map((row) => {
          const ph = keys.map((k) => {
            if (row[k] === undefined) return 'DEFAULT';
            params.push(this._normalizeParam(row[k]));
            return `$${params.length}`;
          });
          return `(${ph.join(', ')})`;
        });

        let conflictSql = '';
        if (this._action === 'upsert' && this._upsertConflict) {
          const conflictCols = this._upsertConflict
            .split(',')
            .map((c) => safeIdent(c.trim()))
            .join(', ');
          const updateCols = keys
            .filter((k) => !this._upsertConflict.split(',').map((c) => c.trim()).includes(k))
            .map((k) => `${safeIdent(k)} = EXCLUDED.${safeIdent(k)}`)
            .join(', ');
          conflictSql = updateCols
            ? `ON CONFLICT (${conflictCols}) DO UPDATE SET ${updateCols}`
            : `ON CONFLICT (${conflictCols}) DO NOTHING`;
        }

        const returningSql = this._returning ? 'RETURNING *' : '';
        const sql = `INSERT INTO ${tableIdent} (${colsSql}) VALUES ${valueClauses.join(', ')} ${conflictSql} ${returningSql}`;
        const res = await this.pglite.query(sql, params);

        if (this._singleMode === 'single') {
          return { data: res.rows[0] || null, error: null };
        }
        return { data: res.rows, error: null };
      }

      if (this._action === 'update') {
        const keys = Object.keys(this._payload || {});
        if (!keys.length) return { data: [], error: null };
        const sets = keys.map((k) => {
          params.push(this._normalizeParam(this._payload[k]));
          return `${safeIdent(k)} = $${params.length}`;
        });
        const whereSql = this._buildWhere(params);
        const returningSql = this._returning ? 'RETURNING *' : '';
        const sql = `UPDATE ${tableIdent} SET ${sets.join(', ')} ${whereSql} ${returningSql}`;
        const res = await this.pglite.query(sql, params);

        if (this._singleMode === 'single') {
          if (!res.rows.length) {
            return { data: null, error: { code: 'PGRST116', message: 'Row not found' } };
          }
          return { data: res.rows[0], error: null };
        }
        if (this._singleMode === 'maybeSingle') {
          return { data: res.rows[0] || null, error: null };
        }
        return { data: res.rows, error: null };
      }

      if (this._action === 'delete') {
        const whereSql = this._buildWhere(params);
        const sql = `DELETE FROM ${tableIdent} ${whereSql} RETURNING *`;
        const res = await this.pglite.query(sql, params);
        return { data: res.rows, error: null };
      }

      return { data: null, error: { message: 'Unsupported action' } };
    } catch (err) {
      return {
        data: null,
        error: {
          code: err.code || 'PG_ERROR',
          message: err.message,
        },
      };
    }
  }

  then(resolve, reject) {
    return this._execute().then(resolve, reject);
  }
}

export function createPgliteSupabaseClient(pglite) {
  return {
    from(table) {
      return new PgliteQueryBuilder(pglite, table);
    },
  };
}
