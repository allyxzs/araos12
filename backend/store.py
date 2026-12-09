"""In-memory store usado quando o MongoDB não está configurado.

Implementa o subconjunto da API do Motor (driver assíncrono do MongoDB)
que o server.py usa, para o ARAOS 12 rodar sem nenhum serviço externo:
basta `uvicorn server:app`. Quando MONGO_URL está definido e o motor
está instalado, o app usa o MongoDB de verdade.
"""

import copy
import uuid


class _InsertResult:
    def __init__(self, inserted_id):
        self.inserted_id = inserted_id


class _UpdateResult:
    def __init__(self, matched_count, modified_count):
        self.matched_count = matched_count
        self.modified_count = modified_count


class _DeleteResult:
    def __init__(self, deleted_count):
        self.deleted_count = deleted_count


class _Cursor:
    """Cursor mínimo: sort() -> limit() -> to_list(n)."""

    def __init__(self, docs):
        self._docs = docs

    def sort(self, key, direction=-1):
        if isinstance(key, (list, tuple)):
            # Motor aceita [(campo, direção), ...]
            for field, direction in reversed(key):
                self._docs.sort(key=lambda d: d.get(field, ""), reverse=direction < 0)
        else:
            self._docs.sort(key=lambda d: d.get(key, ""), reverse=direction < 0)
        return self

    def limit(self, n):
        self._docs = self._docs[:n]
        return self

    async def to_list(self, length=None):
        if length is None:
            return copy.deepcopy(self._docs)
        return copy.deepcopy(self._docs[:length])


def _matches(doc, query):
    if not query:
        return True
    for key, value in query.items():
        if isinstance(value, dict):
            # Suporte mínimo a operadores usados no app (nenhum hoje, mas
            # mantém o comportamento previsível caso apareçam).
            if "$in" in value:
                if doc.get(key) not in value["$in"]:
                    return False
            elif "$ne" in value:
                if doc.get(key) == value["$ne"]:
                    return False
            else:
                return False
        elif doc.get(key) != value:
            return False
    return True


class InMemoryCollection:
    def __init__(self, name):
        self.name = name
        self._docs = []

    async def insert_one(self, doc):
        doc = copy.deepcopy(doc)
        if "_id" not in doc:
            doc["_id"] = str(uuid.uuid4())
        self._docs.append(doc)
        return _InsertResult(doc["_id"])

    async def find_one(self, query=None, projection=None):
        for doc in self._docs:
            if _matches(doc, query or {}):
                found = copy.deepcopy(doc)
                if projection:
                    for field, include in projection.items():
                        if include == 0 and field in found:
                            del found[field]
                return found
        return None

    def find(self, query=None, projection=None):
        docs = []
        for doc in self._docs:
            if _matches(doc, query or {}):
                found = copy.deepcopy(doc)
                if projection:
                    for field, include in projection.items():
                        if include == 0 and field in found:
                            del found[field]
                docs.append(found)
        return _Cursor(docs)

    async def update_one(self, query, update, upsert=False):
        for doc in self._docs:
            if _matches(doc, query or {}):
                if "$set" in update:
                    doc.update(copy.deepcopy(update["$set"]))
                return _UpdateResult(1, 1)
        if upsert:
            new_doc = dict(query or {})
            if "$set" in update:
                new_doc.update(copy.deepcopy(update["$set"]))
            await self.insert_one(new_doc)
            return _UpdateResult(0, 0)
        return _UpdateResult(0, 0)

    async def delete_one(self, query):
        for i, doc in enumerate(self._docs):
            if _matches(doc, query or {}):
                del self._docs[i]
                return _DeleteResult(1)
        return _DeleteResult(0)

    async def delete_many(self, query):
        before = len(self._docs)
        self._docs = [d for d in self._docs if not _matches(d, query or {})]
        return _DeleteResult(before - len(self._docs))

    async def create_index(self, *args, **kwargs):
        return None


class InMemoryDatabase:
    """Banco em memória: db["colecao"] ou db.colecao."""

    def __init__(self):
        self._collections = {}

    def __getitem__(self, name):
        if name not in self._collections:
            self._collections[name] = InMemoryCollection(name)
        return self._collections[name]

    def __getattr__(self, name):
        if name.startswith("_"):
            raise AttributeError(name)
        return self[name]
