import os

from fastapi import FastAPI, Depends, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy import create_engine, Column, Integer, String, Float, Date, asc, desc
from sqlalchemy.ext.declarative import declarative_base
from sqlalchemy.orm import sessionmaker, Session
from pydantic import BaseModel
from datetime import date
from typing import List, Optional

# Database setup
DATABASE_URL = os.getenv("DATABASE_URL", "postgresql://postgres:postgres@db:5432/purchase_orders")

engine = create_engine(DATABASE_URL)
SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)
Base = declarative_base()

# Database model
class PurchaseOrder(Base):
    __tablename__ = "purchase_orders"

    id = Column(Integer, primary_key=True, index=True)
    item_name = Column(String, nullable=False)
    order_date = Column(Date, nullable=False)
    delivery_date = Column(Date, nullable=False)
    quantity = Column(Integer, nullable=False)
    unit_price = Column(Float, nullable=False)
    total_price = Column(Float, nullable=False)

# Pydantic models
class PurchaseOrderBase(BaseModel):
    item_name: str
    order_date: date
    delivery_date: date
    quantity: int
    unit_price: float

class PurchaseOrderCreate(PurchaseOrderBase):
    pass

class PurchaseOrderResponse(PurchaseOrderBase):
    id: int
    total_price: float

    class Config:
        from_attributes = True

# New cursor-page model
class PurchaseOrderCursorPage(BaseModel):
    items: List[PurchaseOrderResponse]
    next_cursor: Optional[int]
    has_more: bool

# Create tables
Base.metadata.create_all(bind=engine)

# FastAPI app
app = FastAPI(title="Purchase Order API")

# CORS middleware
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Dependency
def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()

# API endpoints
@app.get("/")
def read_root():
    return {"message": "Purchase Order API"}

@app.get("/api/purchase-orders", response_model=List[PurchaseOrderResponse])
def get_purchase_orders(db: Session = Depends(get_db)):
    orders = db.query(PurchaseOrder).all()
    return orders

@app.get("/api/purchase-orders/cursor", response_model=PurchaseOrderCursorPage)
def get_purchase_orders_cursor(
    limit: int = 50,
    cursor: Optional[int] = None,
    search: Optional[str] = Query(None, description="Search by item_name"),
    sort_by: str = Query("id", pattern="^(id|order_date|delivery_date|total_price)$"),
    sort_dir: str = Query("asc", pattern="^(asc|desc)$"),
    db: Session = Depends(get_db),
):
    """
    Cursor-based pagination over purchase orders.
    - Ordered by chosen field ascending/descending.
    - `cursor` is last seen ID (still used to paginate).
    - Optional search on item_name.
    """
    limit = max(1, min(limit, 200))

    sort_column_map = {
        "id": PurchaseOrder.id,
        "order_date": PurchaseOrder.order_date,
        "delivery_date": PurchaseOrder.delivery_date,
        "total_price": PurchaseOrder.total_price,
    }
    sort_column = sort_column_map.get(sort_by, PurchaseOrder.id)
    sort_fn = asc if sort_dir == "asc" else desc

    query = db.query(PurchaseOrder)

    if search:
        ilike_pattern = f"%{search}%"
        query = query.filter(PurchaseOrder.item_name.ilike(ilike_pattern))

    # Cursor is still based on ID to keep logic simple and index-friendly
    if cursor is not None:
        query = query.filter(PurchaseOrder.id > cursor)

    query = query.order_by(sort_fn(sort_column))

    rows = query.limit(limit + 1).all()
    has_more = len(rows) > limit
    items = rows[:limit]
    next_cursor = items[-1].id if has_more else None

    return PurchaseOrderCursorPage(
        items=items,
        next_cursor=next_cursor,
        has_more=has_more,
    )

@app.get("/api/purchase-orders/{order_id}", response_model=PurchaseOrderResponse)
def get_purchase_order(order_id: int, db: Session = Depends(get_db)):
    order = db.query(PurchaseOrder).filter(PurchaseOrder.id == order_id).first()
    if not order:
        raise HTTPException(status_code=404, detail="Purchase order not found")
    return order

@app.post("/api/purchase-orders", response_model=PurchaseOrderResponse, status_code=201)
def create_purchase_order(order: PurchaseOrderCreate, db: Session = Depends(get_db)):
    total_price = order.quantity * order.unit_price
    db_order = PurchaseOrder(
        **order.model_dump(),
        total_price=total_price
    )
    db.add(db_order)
    db.commit()
    db.refresh(db_order)
    return db_order

@app.delete("/api/purchase-orders/{order_id}", status_code=204)
def delete_purchase_order(order_id: int, db: Session = Depends(get_db)):
    order = db.query(PurchaseOrder).filter(PurchaseOrder.id == order_id).first()
    if not order:
        raise HTTPException(status_code=404, detail="Purchase order not found")
    db.delete(order)
    db.commit()
    return None
