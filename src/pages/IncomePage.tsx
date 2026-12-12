import CategoryFilter from "@/components/CategoryFilter";
import { cropImage } from "@/services/cropPhotoService";
import FloatingActionButton from "@/components/FloatingActionButton";
import PageNavHeader from "@/components/PageNavHeader";
import QuickSaleDialog from "@/components/QuickSaleDialog";
import GroupedRecordList from "@/components/GroupedRecordList";
import RecordFilterBar from "@/components/RecordFilterBar";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { useCropFilter } from "@/contexts/CropFilterContext";
import { useLanguage } from "@/contexts/LanguageContext";
import { useAuth } from "@/contexts/AuthContext";
import { useYearFilter } from "@/contexts/YearFilterContext";
import { getExpenses } from "@/services/expenseService";
import {
  createIncome,
  deleteIncome,
  getIncome,
  updateIncome,
} from "@/services/incomeService";
import type { Expense, Income, IncomeFormData } from "@/types";
import UserAvatar from "@/components/UserAvatar";
import RecordRow from "@/components/RecordRow";
import { matchesSearch } from "@/lib/utils";
import { formatBaht, isAutoExpenseOf } from "@/lib/quickDefaults";
import { AlertCircle, TrendingUp } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";

const incomeDate = (i: Income) => i.income_date;
const incomeAmount = (i: Income) => Number(i.total) || 0;

const IncomePage = () => {
  const { t } = useLanguage();
  const { user } = useAuth();
  const [incomeList, setIncomeList] = useState<Income[]>([]);
  const { selectedCropId, crops: contextCrops, selectedCrop } = useCropFilter();
  const crops = contextCrops;
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [selectedIncome, setSelectedIncome] = useState<Income | null>(null);
  const [selectedCategory, setSelectedCategory] = useState(t('all'));
  const [search, setSearch] = useState('');

  const { inPeriod } = useYearFilter();

  // Extract unique categories from income
  const incomeCategories = useMemo(() => {
    const uniqueCategories = [...new Set(incomeList.map(income => income.categories?.name).filter(Boolean))];
    return uniqueCategories.map((name, index) => ({
      id: `category-${index}`,
      name: name || t('uncategorized'),
      color: ['green', 'blue', 'red', 'yellow', 'purple', 'orange'][index % 6]
    }));
  }, [incomeList, t]);

  // Filter income list based on selected crop, year, and category
  const filteredIncomeList = useMemo(() => {
    return incomeList.filter((income) => {
      const matchesYear = inPeriod(income.income_date);
      const matchesCrop = !selectedCropId || income.crop_id === selectedCropId;
      const matchesCategory = selectedCategory === t('all') || income.categories?.name === selectedCategory;
      return (
        matchesYear &&
        matchesCrop &&
        matchesCategory &&
        matchesSearch(search, [
          income.categories?.name,
          income.crops?.name,
          income.detail,
          income.unit,
          income.total,
          income.sub_total,
          income.price,
          income.amount,
          income.profiles?.display_name,
        ])
      );
    });
  }, [incomeList, selectedCropId, inPeriod, selectedCategory, search]);

  const refreshIncome = async () => {
    try {
      const incomeData = await getIncome();
      setIncomeList(incomeData as unknown as Income[]);
    } catch (err: any) {
      setError(err.message);
    }
  };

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
        const [incomeData, expensesData] = await Promise.all([getIncome(), getExpenses()]);
        setIncomeList(incomeData as unknown as Income[]);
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
    setSelectedIncome(null);
  };

  const handleSubmitSale = async (data: IncomeFormData) => {
    try {
      if (selectedIncome) {
        await updateIncome(selectedIncome.id, data);
      } else {
        await createIncome(data);
      }
      // Deductions are saved as expenses, so refresh both lists
      await Promise.all([refreshIncome(), refreshExpenses()]);
      setError(null);
      closeModal();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : String(err));
    }
  };

  const handleDeleteIncome = async () => {
    if (!selectedIncome) return;
    if (window.confirm(t("quick.confirmDeleteSale"))) {
      try {
        await deleteIncome(selectedIncome.id);
        await Promise.all([refreshIncome(), refreshExpenses()]);
        closeModal();
      } catch (err: any) {
        setError(err.message);
      }
    }
  };

  // Opened from an auto-created expense on the Expense page: jump straight into that sale
  const location = useLocation();
  const navigate = useNavigate();
  const navState = location.state as { openIncomeId?: string; newSale?: boolean } | null;
  const openIncomeId = navState?.openIncomeId;
  const wantsNewSale = !!navState?.newSale;
  useEffect(() => {
    if (loading || (!openIncomeId && !wantsNewSale)) return;
    if (openIncomeId) {
      const target = incomeList.find((i) => i.id === openIncomeId);
      if (target) {
        setSelectedIncome(target);
        setIsModalOpen(true);
      }
    } else {
      // "Record sale" shortcut from the dashboard
      setSelectedIncome(null);
      setIsModalOpen(true);
    }
    navigate(location.pathname, { replace: true, state: null });
  }, [loading, openIncomeId, wantsNewSale, incomeList, navigate, location.pathname]);

  const handleOpenModal = (income?: Income) => {
    if (income) {
      setSelectedIncome(income);
    } else {
      setSelectedIncome(null);
    }
    setIsModalOpen(true);
  };

  const renderIncomeItem = (income: Income) => {
    const linkedExpenses = (income.expenses || []).filter(Boolean);
    const autoDeductions = linkedExpenses.filter((exp) => isAutoExpenseOf(exp, income.id));
    const manualLinked = linkedExpenses.filter((exp) => !isAutoExpenseOf(exp, income.id));
    const manualLinkedSum = manualLinked.reduce((sum, exp) => sum + (Number(exp.total) || 0), 0);
    const isOwn = user?.id === income.user_id;
    const editedByOther = income.updated_by && income.updated_by !== income.user_id;
    return (
      <RecordRow
        // Only show who recorded it when it isn't you (shared crops)
        avatar={
          !isOwn && (
            <UserAvatar
              displayName={income.profiles?.display_name}
              avatarUrl={income.profiles?.avatar_url}
              className="h-5 w-5 text-[10px]"
            />
          )
        }
        title={income.categories?.name || t('uncategorized')}
        amount={`฿${formatBaht(Number(income.total) || 0)}`}
        amountClassName="text-green-600"
        meta={[
          // The crop is already obvious when the list is filtered to one crop
          !selectedCropId && (income.crops?.name || t('noCrop')),
          income.amount > 0 &&
            `${formatBaht(income.amount)} ${income.unit || ''} × ฿${formatBaht(Number(income.price) || 0)}`,
          editedByOther &&
            `${t('editedBy')} ${income.updated_by === user?.id ? t('you') : income.updater?.display_name || t('cropMember')}`,
        ]}
      >
        {(autoDeductions.length > 0 || manualLinked.length > 0) && (
          <p className="truncate text-xs text-red-600/90">
            {autoDeductions
              .map((exp) => `−฿${formatBaht(Number(exp.total) || 0)} ${exp.categories?.name ?? ''}`)
              .concat(
                manualLinked.length > 0
                  ? [`−฿${formatBaht(manualLinkedSum)} ${t('linkedTo')} ${manualLinked.length} ${t('items')}`]
                  : [],
              )
              .join(' · ')}
          </p>
        )}
        {income.detail && <p className="truncate text-xs text-muted-foreground/80">{income.detail}</p>}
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
        title={t('income')}
        description={t('trackAndManageIncome')}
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
          categories={incomeCategories}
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
            <TrendingUp className="h-5 w-5 text-green-600" />
            <span className="text-sm text-muted-foreground">
              {selectedCropId ? `${t('filteredIncome')}:` : `${t('totalIncome')}:`}
            </span>
            <span className="text-lg font-semibold text-green-600">
              ฿
              {filteredIncomeList
                .reduce((sum, income) => sum + income.sub_total, 0)
                .toLocaleString("en-US")}
            </span>
            <span className="text-sm text-muted-foreground">
              ({filteredIncomeList.length} {t('records')}
              {selectedCropId &&
                incomeList.length !== filteredIncomeList.length &&
                ` of ${incomeList.length}`}
              )
            </span>
          </div>
        </CardContent>
      </Card>

      {/* Income List */}
      <GroupedRecordList
        records={filteredIncomeList}
        getDate={incomeDate}
        getAmount={incomeAmount}
        totalPrefix="+"
        totalClassName="text-green-600"
        onRecordClick={handleOpenModal}
        renderItem={renderIncomeItem}
        emptyText={search ? t('noMatchingRecords') : t('noRecordsYet')}
      />

      <FloatingActionButton variant="income" onClick={() => handleOpenModal()} />

      <QuickSaleDialog
        isOpen={isModalOpen}
        onClose={closeModal}
        onSubmit={handleSubmitSale}
        onDelete={() => void handleDeleteIncome()}
        onExpenseAdded={() => void refreshExpenses()}
        crops={crops}
        incomes={incomeList}
        expenses={expenses}
        editing={selectedIncome}
        defaultCropId={selectedCropId}
      />
    </div>
  );
};

export default IncomePage;
