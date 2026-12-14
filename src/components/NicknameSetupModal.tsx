'use client'

import { useState, useEffect } from 'react'
import { createClient } from '@/utils/supabase/client'
import { notifyNicknameSaved, useAuthUser } from '@/hooks/useAuthUser'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Button } from '@/components/ui/button'
import { Info } from 'lucide-react'
import {
  EXCEL_DIALOG_CLASS,
  ExcelMessageBody,
  ExcelTitleBar,
  excelDefaultButton,
  excelDescriptionClass,
  excelTitleClass,
} from '@/components/excel/messageBox'

export default function NicknameSetupModal({ variant = 'classic' }: { variant?: 'classic' | 'excel' }) {
  // 본인 프로필 조회는 헤더와 같이 쓴다 (docs/specs/db-perf/optimizations.md 닉네임 조회).
  // 조회 실패(unknown)는 닉네임 유무를 모르므로 창을 열지 않는다
  const { user, nicknameStatus } = useAuthUser()
  const isOpen = !!user && nicknameStatus === 'missing'
  const [nickname, setNickname] = useState('')
  const [isDuplicate, setIsDuplicate] = useState<boolean | null>(null)
  const [isChecking, setIsChecking] = useState(false)
  const [isSubmitting, setIsSubmitting] = useState(false)

  const supabase = createClient()

  useEffect(() => {
    if (!nickname) {
      setIsDuplicate(null)
      return
    }

    setIsChecking(true)
    const timeout = setTimeout(async () => {
      const { data } = await supabase.from('profiles').select('nickname').eq('nickname', nickname).single()
      setIsDuplicate(!!data)
      setIsChecking(false)
    }, 500)

    return () => clearTimeout(timeout)
  }, [nickname, supabase])

  const handleSubmit = async () => {
    if (!nickname || isDuplicate || isChecking || !user) return
    setIsSubmitting(true)

    // 1. Insert into profiles
    const { error: profileError } = await supabase.from('profiles').insert({
      id: user.id,
      nickname
    })

    if (profileError) {
      // if it's a constraint violation
      if (profileError.code === '23505') {
        setIsDuplicate(true)
      } else {
        alert('오류가 발생했습니다: ' + profileError.message)
      }
      setIsSubmitting(false)
      return
    }

    // 새로고침하지 않고 헤더 닉네임을 바로 바꾼다. 이 창도 닉네임 상태가 바뀌어 닫힌다
    setIsSubmitting(false)
    notifyNicknameSaved(nickname)
  }

  const canSubmit = !!nickname && isDuplicate !== true && !isChecking && !isSubmitting
  const status = nickname ? (isChecking ? '확인 중...' : isDuplicate ? '이미 사용 중인 닉네임입니다.' : '사용 가능한 닉네임입니다.') : null
  const buttonLabel = isSubmitting ? '저장 중...' : '시작하기'

  if (variant === 'excel') {
    return (
      <Dialog open={isOpen}>
        <DialogContent
          mobileSheet
          className={`${EXCEL_DIALOG_CLASS} [&>button]:hidden`}
          onEscapeKeyDown={(e) => e.preventDefault()}
          onInteractOutside={(e) => e.preventDefault()}
        >
          <ExcelTitleBar />
          <ExcelMessageBody
            icon={<Info className="h-8 w-8 text-[#0078d4]" />}
            text={
              <>
                <DialogTitle className={excelTitleClass}>환영합니다!</DialogTitle>
                <DialogDescription className={excelDescriptionClass}>뉴맨틀에서 사용할 닉네임을 설정해주세요.</DialogDescription>
              </>
            }
            extra={
              <div className="mt-4">
                {/* 셀처럼 네모난 칸, 고르면 녹색 테두리. 모바일은 16px 미만이면 iOS가 화면을 확대해서 16px */}
                <input
                  placeholder="닉네임 입력"
                  value={nickname}
                  onChange={(e) => setNickname(e.target.value)}
                  maxLength={10}
                  className="w-full h-8 px-2 border border-[#c6c6c6] bg-white text-base sm:text-[13px] text-gray-900 placeholder:text-gray-400 outline-none focus:border-[#217346] focus:outline focus:outline-1 focus:outline-[#217346] focus:-outline-offset-1"
                />
                {status && (
                  <p className={`mt-1 text-[12px] ${isDuplicate ? 'text-red-600' : 'text-[#217346]'}`}>{status}</p>
                )}
              </div>
            }
            buttons={
              <button onClick={handleSubmit} disabled={!canSubmit} className={excelDefaultButton}>
                {buttonLabel}
              </button>
            }
          />
        </DialogContent>
      </Dialog>
    )
  }

  return (
    <Dialog open={isOpen}>
      <DialogContent
        mobileSheet
        className="sm:max-w-md [&>button]:hidden"
        onEscapeKeyDown={(e) => e.preventDefault()}
        onInteractOutside={(e) => e.preventDefault()}
      >
        <DialogHeader>
          <DialogTitle>환영합니다!</DialogTitle>
          <DialogDescription>
            뉴맨틀에서 사용할 닉네임을 설정해주세요.
          </DialogDescription>
        </DialogHeader>
        <div className="flex flex-col gap-4 py-4">
          <Input
            placeholder="닉네임 입력"
            value={nickname}
            onChange={(e) => setNickname(e.target.value)}
            maxLength={10}
          />
          {status && (
            <p className={`text-sm ${isDuplicate ? 'text-red-500 dark:text-red-400' : 'text-green-500 dark:text-green-400'}`}>
              {status}
            </p>
          )}
          <Button
            onClick={handleSubmit}
            disabled={!canSubmit}
            className="w-full bg-brand-solid hover:bg-brand-solid-hover font-semibold border border-input dark:border-transparent"
          >
            {buttonLabel}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  )
}
