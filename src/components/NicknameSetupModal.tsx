'use client'

import { useState, useEffect } from 'react'
import { createClient } from '@/utils/supabase/client'
import { notifyNicknameSaved, useAuthUser } from '@/hooks/useAuthUser'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Button } from '@/components/ui/button'

export default function NicknameSetupModal() {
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

  return (
    <Dialog open={isOpen}>
      <DialogContent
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
          {nickname && (
            <p className={`text-sm ${isDuplicate ? 'text-red-500 dark:text-red-400' : 'text-green-500 dark:text-green-400'}`}>
              {isChecking ? '확인 중...' :
                isDuplicate ? '이미 사용 중인 닉네임입니다.' :
                  '사용 가능한 닉네임입니다.'}
            </p>
          )}
          <Button
            onClick={handleSubmit}
            disabled={!nickname || isDuplicate === true || isChecking || isSubmitting}
            className="w-full bg-blue-600 dark:bg-blue-700 hover:bg-blue-700 dark:hover:bg-blue-800 font-semibold border border-input dark:border-transparent"
          >
            {isSubmitting ? '저장 중...' : '시작하기'}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  )
}
