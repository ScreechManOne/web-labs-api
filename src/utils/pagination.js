export function getPagination(query) {
  const page = Math.max(1, Number.parseInt(query.page, 10) || 1);
  const limit = Math.min(100, Math.max(1, Number.parseInt(query.limit, 10) || 10));
  return { page, limit, skip: (page - 1) * limit };
}

export function paginated(data, total, { page, limit }) {
  const totalPages = Math.max(1, Math.ceil(total / limit));
  return { data, pagination: { page, limit, total, totalPages, hasMore: page < totalPages } };
}
