import CategoryFilter from "@/components/CategoryFilter";
import { cropImage } from "@/services/cropPhotoService";
import FloatingActionButton from "@/components/FloatingActionButton";
import PageNavHeader from "@/components/PageNavHeader";
import QuickSaleDialog from "@/components/QuickSaleDialog";
import RecordList from "@/components/RecordList";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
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
import { formatBaht, isAutoExpenseOf } from "@/lib/quickDefaults";
import { AlertCircle, Calendar, TrendingUp } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";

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
      return matchesYear && matchesCrop && matchesCategory;
    });
  }, [incomeList, selectedCropId, inPeriod, selectedCategory]);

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

  const getLinkedExpenses = (income: Income) => {
    return income.expenses || [];
  };

  // const calculateNetIncome = (income: Income) => {
  //   const linkedExpenses = getLinkedExpenses(income);
  //   const linkedExpensesTotal = linkedExpenses.reduce((sum, exp) => sum + exp.amount, 0);
  //   return income.sub_total - linkedExpensesTotal;
  // };

  const renderIncomeItem = (income: Income) => {
    const linkedExpenses = getLinkedExpenses(income).filter(Boolean);
    const autoDeductions = linkedExpenses.filter((exp) => isAutoExpenseOf(exp, income.id));
    const manualLinked = linkedExpenses.filter((exp) => !isAutoExpenseOf(exp, income.id));
    const isOwn = user?.id === income.user_id;
    const displayName =
      income.profiles?.display_name ||
      (isOwn ? user?.user_metadata?.full_name || user?.email : null);
    const avatarUrl =
      income.profiles?.avatar_url ||
      (isOwn ? user?.user_metadata?.avatar_url : null);
    // const netIncome = calculateNetIncome(income);
    return (
      <div className="flex justify-between items-start">
        <div className="flex-1">
          <div className="flex items-center gap-2 mb-2">
            <UserAvatar
              displayName={displayName}
              avatarUrl={avatarUrl}
              size="sm"
            />
            <h3 className="font-semibold text-foreground">
              {income.categories?.name || "Uncategorized"}
            </h3>
            <Badge variant="secondary">{income.crops?.name || "No Crop"}</Badge>
          </div>
          <div className="flex items-center gap-1 text-sm text-muted-foreground mb-1">
            <Calendar className="h-3 w-3" />
            {new Date(income.income_date).toLocaleDateString()}
          </div>
          {income.detail && (
            <p className="text-sm text-muted-foreground mb-1">
              {income.detail}
            </p>
          )}
          {income.updated_by && income.updated_by !== income.user_id && (
            <p className="text-xs text-muted-foreground italic mb-1">
              {t('editedBy')} {income.updated_by === user?.id ? t('you') : income.updater?.display_name || t('cropMember')}
            </p>
          )}
          {income.amount > 0 && (
            <div className="text-xs text-muted-foreground tabular-nums">
              {formatBaht(income.amount)} {income.unit || ""} × ฿{formatBaht(income.price)} = ฿
              {formatBaht(income.sub_total)}
            </div>
          )}
          {autoDeductions.length > 0 && (
            <div className="text-xs text-red-600">
              {t("quick.deducted")}{" "}
              {autoDeductions
                .map((exp) => `${exp.categories?.name ?? ""} ฿${formatBaht(Number(exp.total) || 0)}`)
                .join(", ")}
            </div>
          )}
          {manualLinked.length > 0 && (
            <div className="text-xs text-muted-foreground">
              {t('linkedTo')} {manualLinked.length} {t('items')} ฿
              {formatBaht(manualLinked.reduce((sum, exp) => sum + (Number(exp.total) || 0), 0))}
            </div>
          )}
        </div>
        <div className="text-right">
          <div className="flex items-center gap-1 text-lg font-semibold text-green-600 mb-1">
            ฿{income.total?.toLocaleString("en-US")}
          </div>
          {/* {linkedExpenses.length > 0 && (
            <div className="text-sm text-muted-foreground">
              Exp: ฿{linkedExpenses.reduce((sum, exp) => sum + exp.amount, 0).toLocaleString('en-US')}
            </div>
          )} */}
        </div>
      </div>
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

      {/* Category Filter */}
      <div className="sticky-under-header sticky z-10 -mx-4 px-4 py-2 bg-background/95 backdrop-blur-sm border-b">
        <CategoryFilter
          categories={incomeCategories}
          selectedCategory={selectedCategory}
          onCategoryChange={setSelectedCategory}
        />
      </div>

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
      <RecordList
        records={filteredIncomeList}
        onRecordClick={handleOpenModal}
        renderItem={renderIncomeItem}
      />

      <FloatingActionButton onClick={() => handleOpenModal()} />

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
