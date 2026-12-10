'use client'

import { useAuthUser } from '@/hooks/useAuthUser'
import { useEffect, useState } from 'react'
import { X } from 'lucide-react'
import { useAutoDismiss } from '@/hooks/useAutoDismiss'

interface AuthButtonProps {
    /** 다른 안내(첫 방문 모달)가 떠 있는 동안 로그인 말풍선을 숨긴다 */
    hideTooltip?: boolean
    /** 말풍선 정렬. 화면 오른쪽 끝에 있으면 "end"로 버튼 오른쪽에 맞춰 화면 밖으로 잘리지 않게 (docs/archive/ui/header/plan.md 3) */
    tooltipAlign?: 'center' | 'end'
    /** 결과창이 열린 동안 로그인 버튼을 어두운 배경 위로 띄우고 저장 안내 말풍선 (docs/archive/ui/result-box/plan.md 요구사항 8) */
    spotlight?: boolean
    /** excel은 녹색 헤더 위라 옆 아이콘 버튼과 같은 밝은 버튼 + 녹색 글씨 (docs/specs/excel-ui Dec-16) */
    variant?: 'classic' | 'excel'
}

const LOGIN_STYLE = {
    // 다크 상단바에서 꽉 찬 파랑이 가장 밝은 덩어리가 되어, 다크만 한 톤 어둡게
    classic: 'rounded-md bg-blue-600 dark:bg-blue-700 text-white hover:bg-blue-700 dark:hover:bg-blue-800 border border-input dark:border-transparent',
    excel: 'rounded-sm border border-gray-300 bg-[#f3f2f1] text-[#217346] hover:bg-[#e1dfdd]',
}

const SPOTLIGHT_TOOLTIP_ID = 'login-spotlight-tooltip'
/** 결과창이 이 표시가 붙은 요소를 누를 때는 바깥 클릭으로 닫히지 않는다 (GameResult.tsx) */
export const SPOTLIGHT_ATTR = 'data-result-spotlight'

export default function AuthButton({ hideTooltip = false, tooltipAlign = 'center', spotlight = false, variant = 'classic' }: AuthButtonProps) {
    const { user, isLoading, signedOutUnknown } = useAuthUser()
    const [showTooltip, setShowTooltip] = useState(false)

    useEffect(() => {
        const dismissed = localStorage.getItem('login-tooltip-dismissed')
        if (!dismissed) setShowTooltip(true)
    }, [])

    const dismissTooltip = () => {
        localStorage.setItem('login-tooltip-dismissed', '1')
        setShowTooltip(false)
    }

    // 보인 지 5초 뒤 닫은 것과 같이 처리 (docs/archive/ui/header/plan.md 5)
    // 강조 말풍선이 떠 있는 동안 기존 말풍선은 숨긴다 (5초 카운트도 멈춤)
    const tooltipVisible = !isLoading && !user && showTooltip && !hideTooltip && !spotlight
    const spotlightVisible = !isLoading && !user && spotlight
    useAutoDismiss(tooltipVisible, dismissTooltip)

    // 로그인 확인 전에도 로그인 버튼을 바로 보인다. 로그인 쿠키가 있으면 globals.css가 숨긴다
    if (isLoading) {
        return (
            <a href="/login" className={`guest-only text-sm px-3 py-1.5 ${LOGIN_STYLE[variant]} transition font-semibold whitespace-nowrap`}>
                로그인
            </a>
        )
    }

    // 로그인하면 닉네임 버튼(SettingsButton)이 이 자리를 대신한다
    // 로그인 정보를 못 가져왔어도 세션이 남아 있으면 로그인 버튼을 보이지 않는다. 장애 중 누르면 실패하고, 새로고침하면 회원으로 돌아온다
    if (user || signedOutUnknown) return null

    return (
        <div className="relative flex flex-col items-center">
            {/* 강조: 모달 배경(z-50) 위로 올리고, 모달이 막은 클릭(body pointer-events: none)도 받는다 */}
            <a
                href="/login"
                aria-describedby={spotlightVisible ? SPOTLIGHT_TOOLTIP_ID : undefined}
                {...(spotlightVisible ? { [SPOTLIGHT_ATTR]: '' } : {})}
                className={`text-sm px-3 py-1.5 ${LOGIN_STYLE[variant]} transition font-semibold whitespace-nowrap ${spotlightVisible ? 'relative z-[60] pointer-events-auto shadow-[0_0_18px_6px_rgba(147,197,253,0.75)] dark:shadow-[0_0_14px_4px_rgba(147,197,253,0.4)]' : ''}`}
            >
                로그인
            </a>
            {spotlightVisible && (
                <div
                    id={SPOTLIGHT_TOOLTIP_ID}
                    className={`absolute top-full mt-2.5 ${tooltipAlign === 'end' ? 'right-0' : ''} bg-white dark:bg-zinc-900 text-gray-800 dark:text-zinc-100 text-xs sm:text-sm font-medium rounded-md px-2.5 py-1.5 whitespace-nowrap leading-tight shadow-lg z-[9999]`}
                >
                    로그인해서 오늘의 플레이 기록을 저장하세요!
                    <div className={`absolute -top-1 ${tooltipAlign === 'end' ? 'right-6' : 'left-1/2 -translate-x-1/2'} w-2 h-2 bg-white dark:bg-zinc-900 rotate-45`} />
                </div>
            )}
            {tooltipVisible && (
                <div
                    className={`absolute top-full mt-1.5 ${tooltipAlign === 'end' ? 'right-0' : ''} bg-white dark:bg-zinc-900 text-gray-700 dark:text-zinc-200 text-xs rounded-md px-2 py-1.5 whitespace-nowrap leading-tight text-center shadow-md border border-gray-200 dark:border-zinc-800 z-[9999] cursor-pointer`}
                    onClick={dismissTooltip}
                >
                    <button
                        onClick={(e) => { e.stopPropagation(); dismissTooltip() }}
                        aria-label="로그인 안내 닫기"
                        className="absolute -top-1.5 -right-1.5 w-4 h-4 bg-gray-400 dark:bg-zinc-500 hover:bg-gray-500 text-white rounded-full flex items-center justify-center"
                    >
                        <X size={10} />
                    </button>
                    비로그인은<br />기록이 날아가요 😲
                    <div className={`absolute -top-1 ${tooltipAlign === 'end' ? 'right-6' : 'left-1/2 -translate-x-1/2'} w-2 h-2 bg-white dark:bg-zinc-900 border-l border-t border-gray-200 dark:border-zinc-800 rotate-45`} />
                </div>
            )}
        </div>
    )
}
