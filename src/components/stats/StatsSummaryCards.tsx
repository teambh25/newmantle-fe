import React from "react";
import { motion } from "framer-motion";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { StatSummary } from "@/types/stats";
import { Trophy, Flame, Target, Lightbulb, TrendingUp, Percent } from "lucide-react";

interface StatsSummaryCardsProps {
  summary: StatSummary;
}

const containerVariants = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: {
      staggerChildren: 0.1,
    },
  },
};

const itemVariants = {
  hidden: { opacity: 0, y: 20 },
  visible: { opacity: 1, y: 0, transition: { duration: 0.5 } },
};

interface SummaryCard {
  title: string;
  /** PC 3열 순서. 위 줄은 정답 일수·연속 기록, 아래 줄은 성공률·두 평균이다 */
  pcOrder: string;
  value: React.ReactNode;
  icon: React.ReactNode;
}

export const StatsSummaryCards: React.FC<StatsSummaryCardsProps> = ({ summary }) => {
  // 모바일 2열 순서다. 한 줄씩 짝이 맞는다
  const cards: SummaryCard[] = [
    {
      title: "총 정답 일수",
      pcOrder: "sm:order-1",
      value: summary.total_success_days,
      icon: <Trophy className="h-5 w-5 text-yellow-500 dark:text-yellow-400" />,
    },
    {
      title: "성공률",
      pcOrder: "sm:order-4",
      value: `${Math.round(summary.success_rate)}%`,
      icon: <Percent className="h-5 w-5 text-indigo-500" />,
    },
    {
      title: "현재 연속 정답",
      pcOrder: "sm:order-2",
      value: `${summary.current_streak}일`,
      icon: <Flame className="h-5 w-5 text-orange-500 dark:text-orange-400" />,
    },
    {
      title: "최대 연속 정답",
      pcOrder: "sm:order-3",
      value: `${summary.max_streak}일`,
      icon: <TrendingUp className="h-5 w-5 text-emerald-500 dark:text-emerald-400" />,
    },
    {
      title: "평균 추측 횟수",
      pcOrder: "sm:order-5",
      value: summary.avg_guess_when_correct.toFixed(1),
      icon: <Target className="h-5 w-5 text-blue-500 dark:text-blue-400" />,
    },
    {
      title: "평균 힌트 사용",
      pcOrder: "sm:order-6",
      value: summary.avg_hints_when_correct.toFixed(1),
      icon: <Lightbulb className="h-5 w-5 text-yellow-300" />,
    },
  ];

  return (
    <motion.div
      variants={containerVariants}
      initial="hidden"
      animate="visible"
      className="grid gap-3 sm:gap-4 grid-cols-2 sm:grid-cols-3"
    >
      {cards.map((card, idx) => (
        <motion.div key={idx} variants={itemVariants} className={`h-full ${card.pcOrder}`}>
          <Card className="h-full hover:shadow-lg transition-shadow bg-card shadow-sm border-gray-200 dark:border-zinc-800">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 p-3 sm:p-4 pb-0 sm:pb-2">
              <CardTitle className="text-xs sm:text-sm font-medium text-gray-600 dark:text-zinc-300 whitespace-nowrap">
                {card.title}
              </CardTitle>
              {card.icon}
            </CardHeader>
            <CardContent className="p-3 sm:p-4 pt-1 sm:pt-0">
              <div className="text-xl sm:text-2xl font-bold text-gray-900 dark:text-zinc-200">{card.value}</div>
            </CardContent>
          </Card>
        </motion.div>
      ))}
    </motion.div>
  );
};
