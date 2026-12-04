# PFE CONNECT

منصة إدارة مشاريع التخرج للجامعات الفرنسية - نظام شامل لإدارة المشاريع، الطلاب، الأساتذة، والشركات.

## المميزات الرئيسية

- **إدارة المستخدمين**: نظام متعدد الأدوار (طالب، أستاذ، شركة، مسؤول)
- **إدارة المشاريع**: إنشاء وتتبع مشاريع التخرج
- **المطابقة الذكية بالذكاء الاصطناعي**: مطابقة المواضيع مع مهارات الطلاب
- **التقييمات**: نظام تقييم شامل للمشاريع
- **الإحصائيات ولوحة التحكم**: رؤى وتحليلات في الوقت الفعلي
- **تصدير البيانات**: تصدير البيانات إلى Excel

## التقنيات المستخدمة

### Backend
- FastAPI (Python 3.12)
- SQLAlchemy ORM
- SQLite (قابل للترقية إلى PostgreSQL)
- JWT Authentication
- Scikit-learn للمطابقة بالذكاء الاصطناعي

### Frontend
- React 18 + TypeScript
- React Router v6
- Tailwind CSS
- Axios
- Chart.js

## التثبيت والتشغيل

### Backend
```bash
cd backend
python -m venv .venv
.venv\Scripts\activate  # Windows
pip install -r requirements.txt
uvicorn app.main:app --reload
```

### Frontend
```bash
cd frontend
npm install
npm run dev
```

## البنية

```
pfe-con/
├── backend/
│   ├── app/
│   │   ├── api/          # API endpoints
│   │   ├── core/         # Configuration
│   │   ├── crud/         # Database operations
│   │   ├── models/       # SQLAlchemy models
│   │   ├── schemas/      # Pydantic schemas
│   │   └── services/     # Business logic
│   ├── alembic/          # Database migrations
│   └── tests/            # Backend tests
│
└── frontend/
    └── src/
        ├── components/   # React components
        ├── pages/        # Page components
        ├── contexts/     # React contexts
        └── lib/          # Utilities
```

## الحسابات الافتراضية

- **Admin**: admin@pfe.fr / Admin123!
- **Student**: student@example.com / Student123!
- **Professor**: prof@example.com / Prof123!
- **Company**: company@example.com / Company123!

## الحالة

✅ **جاهز للإنتاج** - تم الاختبار والتحسين

## الترخيص

© 2025 PFE CONNECT - مشروع تخرج
