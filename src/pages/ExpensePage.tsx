import CategoryFilter from '@/components/CategoryFilter';
import { cropImage } from "@/services/cropPhotoService";
import QuickExpenseDialog from '@/components/QuickExpenseDialog';
import FloatingActionButton from '@/components/FloatingActionButton';
import PageNavHeader from '@/components/PageNavHeader';
import GroupedRecordList from '@/components/GroupedRecordList';
import RecordFilterBar from '@/components/RecordFilterBar';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { useCropFilter } from '@/contexts/CropFilterContext';
import { useLanguage } from '@/contexts/LanguageContext';
import { useAuth } from '@/contexts/AuthContext';
import { useYearFilter } from '@/contexts/YearFilterContext';
import { createExpense, deleteExpense, getExpenses, updateExpense } from '@/services/expenseService';
import type { Expense, ExpenseFormData } from '@/types';
import UserAvatar from '@/components/UserAvatar';
import RecordRow from '@/components/RecordRow';
import { formatBaht } from '@/lib/quickDefaults';
import { matchesSearch } from '@/lib/utils';
import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';

import { Alert, AlertDescription } from '@/components/ui/alert';
import { Skeleton } from '@/components/ui/skeleton';
import { AlertCircle } from 'lucide-react';

const expenseDate = (e: Expense) => e.expense_date;
const expenseAmount = (e: Expense) => Number(e.total) || 0;

const ExpensePage = () => {
  const { t } = useLanguage();
  const { user } = useAuth();
  const navigate = useNavigate();
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const { selectedCropId, crops: contextCrops, selectedCrop } = useCropFilter();
  const crops = contextCrops;
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [selectedExpense, setSelectedExpense] = useState<Expense | null>(null);
  const [selectedCategory, setSelectedCategory] = useState(t('all'));
  const [search, setSearch] = useState('');

  const { inPeriod } = useYearFilter();

  // Extract unique categories from expenses
  const expenseCategories = useMemo(() => {
    const uniqueCategories = [...new Set(expenses.map(expense => expense.categories?.name).filter(Boolean))];
    return uniqueCategories.map((name, index) => ({
      id: `category-${index}`,
      name: name || t('uncategorized'),
      color: ['green', 'blue', 'red', 'yellow', 'purple', 'orange'][index % 6]
    }));
  }, [expenses, t]);

  // Filter expenses list based on selected crop, year, and category
  const filteredExpenses = useMemo(() => {
    return expenses.filter(expense => {
      const matchesYear = inPeriod(expense.expense_date);
      const matchesCrop = !selectedCropId || expense.crop_id === selectedCropId;
      const matchesCategory = selectedCategory === t('all') || expense.categories?.name === selectedCategory;
      return (
        matchesYear &&
        matchesCrop &&
        matchesCategory &&
        matchesSearch(search, [
          expense.categories?.name,
          expense.crops?.name,
          expense.detail,
          expense.unit,
          expense.total,
          expense.cost,
          expense.profiles?.display_name,
        ])
      );
    });
  }, [expenses, selectedCropId, inPeriod, selectedCategory, search]);

  const refreshExpenses = async () => {
    try {
      const expensesData = await getExpenses();
      setExpenses(expensesData as unknown as Expense[]);
    } catch (err: any) {
      setError(err.message);
    }
  };

  useEffect(() => {
    const fetchData = async () => {
      try {
        setLoading(true);
        const expensesData = await getExpenses();
        setExpenses(expensesData as unknown as Expense[]);
        setError(null);
      } catch (err: any) {
        setError(err.message);
      } finally {
        setLoading(false);
      }
    };
    fetchData();
  }, []);

  const closeModal = () => {
    setIsModalOpen(false);
    setSelectedExpense(null);
  };

  const handleSubmitExpense = async (data: ExpenseFormData) => {
    try {
      if (selectedExpense) {
        await updateExpense(selectedExpense.id, data);
      } else {
        await createExpense(data);
      }
      await refreshExpenses();
      setError(null);
      closeModal();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : String(err));
    }
  };

  const handleDeleteExpense = async () => {
    if (!selectedExpense) return;
    if (window.confirm(t('areYouSureDeleteExpense'))) {
      try {
        await deleteExpense(selectedExpense.id);
        await refreshExpenses();
        setIsModalOpen(false);
        setSelectedExpense(null);
      } catch (err: any) {
        setError(err.message);
      }
    }
  };

  const handleOpenModal = (expense?: Expense) => {
    if (expense) {
      // Deductions created from a sale are edited through that sale to keep both in sync
      if (expense.source_income_id) {
        if (window.confirm(`${t('quick.autoExpenseHint')}\n\n${t('quick.openSale')}?`)) {
          navigate('/income', { state: { openIncomeId: expense.source_income_id } });
        }
        return;
      }
      setSelectedExpense(expense);
    } else {
      setSelectedExpense(null);
    }
    setIsModalOpen(true);
  };

  // const handleDeleteWrapper = async () => {
  //   try {
  //     await handleDeleteExpense();
  //   } catch (error) {
  //     // Error is already handled in handleDeleteExpense
  //   }
  // };

  const renderExpenseItem = (expense: Expense) => {
    // Author profile is embedded in the expenses query (profiles join), no extra request
    const isOwn = user?.id === expense.user_id;
    const editedByOther = expense.updated_by && expense.updated_by !== expense.user_id;
    const isLump = Number(expense.amount) === 1 && !expense.unit;
    return (
      <RecordRow
        // Only show who recorded it when it isn't you (shared crops)
        avatar={
          !isOwn && (
            <UserAvatar
              displayName={expense.profiles?.display_name}
              avatarUrl={expense.profiles?.avatar_url}
              className="h-5 w-5 text-[10px]"
            />
          )
        }
        title={expense.categories?.name || t('uncategorized')}
        amount={`฿${formatBaht(Number(expense.total) || 0)}`}
        amountClassName="text-red-600"
        meta={[
          // The crop is already obvious when the list is filtered to one crop
          !selectedCropId && (expense.crops?.name || t('noCrop')),
          !isLump && expense.amount > 0 &&
            `${formatBaht(expense.amount)} ${expense.unit || ''} × ฿${formatBaht(Number(expense.cost) || 0)}`,
          expense.source_income_id && (
            <span className="text-green-700 dark:text-green-400">{t('quick.autoFromSale')}</span>
          ),
          editedByOther &&
            `${t('editedBy')} ${expense.updated_by === user?.id ? t('you') : expense.updater?.display_name || t('cropMember')}`,
        ]}
      >
        {expense.detail && <p className="truncate text-xs text-muted-foreground/80">{expense.detail}</p>}
      </RecordRow>
    );
  };

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="space-y-2">
          <Skeleton className="h-8 w-48" />
          <Skeleton className="h-4 w-96" />
        </div>
        <div className="space-y-3">
          {[1, 2, 3, 4, 5].map((i) => (
            <Card key={i}>
              <CardContent className="p-4">
                <div className="flex justify-between items-center">
                  <div className="space-y-2 flex-1">
                    <Skeleton className="h-4 w-32" />
                    <Skeleton className="h-3 w-48" />
                    <Skeleton className="h-3 w-24" />
                  </div>
                  <Skeleton className="h-6 w-20" />
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6 pb-20">
      {/* Page Header with Cover Image */}
      <PageNavHeader
        title={t('expenses')}
        description={t('trackAndManageExpenses')}
        coverImage={selectedCrop ? cropImage(selectedCrop) : undefined}
      />

      {/* Error Alert */}
      {error && (
        <Alert variant="destructive">
          <AlertCircle className="h-4 w-4" />
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      {/* Search + category filter */}
      <RecordFilterBar search={search} onSearchChange={setSearch}>
        <CategoryFilter
          categories={expenseCategories}
          selectedCategory={selectedCategory}
          onCategoryChange={setSelectedCategory}
        />
      </RecordFilterBar>

      {/* Summary Card */}
      <Card>
        <CardHeader>
          <CardTitle className="text-lg">{t('summary')}</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex items-center gap-2">
            <div className="h-5 w-5 text-red-600">฿</div>
            <span className="text-sm text-muted-foreground">
              {selectedCropId ? t('filteredExpenses') : t('totalExpenses')}
            </span>
            <span className="text-lg font-semibold text-red-600">
              ฿{filteredExpenses.reduce((sum, expense) => sum + expense.total, 0).toLocaleString('en-US')}
            </span>
            <span className="text-sm text-muted-foreground">
              ({filteredExpenses.length} {t('records')}
              {selectedCropId && expenses.length !== filteredExpenses.length && 
                ` ${t('of')} ${expenses.length}`})
            </span>
          </div>
        </CardContent>
      </Card>

      {/* Expenses List */}
      <GroupedRecordList
        records={filteredExpenses}
        getDate={expenseDate}
        getAmount={expenseAmount}
        totalPrefix="−"
        totalClassName="text-red-600"
        onRecordClick={handleOpenModal}
        renderItem={renderExpenseItem}
        emptyText={search ? t('noMatchingRecords') : t('noRecordsYet')}
      />

      <FloatingActionButton variant="expense" onClick={() => handleOpenModal()} />

      <QuickExpenseDialog
        isOpen={isModalOpen}
        onClose={closeModal}
        onSubmit={handleSubmitExpense}
        onDelete={() => void handleDeleteExpense()}
        crops={crops}
        expenses={expenses}
        editing={selectedExpense}
        defaultCropId={selectedCropId}
      />
    </div>
  );
};

export default ExpensePage;
