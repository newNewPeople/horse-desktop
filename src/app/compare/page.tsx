"use client";

import { useState, useEffect, useRef } from "react";
import { AppSidebar } from "@/components/app-sidebar";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Play, Pause, ArrowLeftRight } from "lucide-react";
import type { Horse, Recording } from "@/lib/types";
import { COLLECTION_TYPES } from "@/lib/types";

export default function ComparePage() {
  const [horses, setHorses] = useState<Horse[]>([]);
  const [selectedHorse, setSelectedHorse] = useState("");
  const [recordings, setRecordings] = useState<Recording[]>([]);
  const [leftId, setLeftId] = useState("");
  const [rightId, setRightId] = useState("");
  const [leftUrl, setLeftUrl] = useState("");
  const [rightUrl, setRightUrl] = useState("");
  const leftRef = useRef<HTMLVideoElement>(null);
  const rightRef = useRef<HTMLVideoElement>(null);
  const [leftPlaying, setLeftPlaying] = useState(false);
  const [rightPlaying, setRightPlaying] = useState(false);

  useEffect(() => {
    fetch("/api/horses?is_active=true").then((r) => r.json()).then((j) => {
      if (j.data) setHorses(j.data);
    });
  }, []);

  useEffect(() => {
    if (selectedHorse) {
      fetch(`/api/recordings?horse_id=${selectedHorse}`).then((r) => r.json()).then((j) => {
        if (j.data) setRecordings(j.data);
        setLeftId("");
        setRightId("");
        setLeftUrl("");
        setRightUrl("");
      });
    }
  }, [selectedHorse]);

  useEffect(() => {
    if (leftId) {
      const rec = recordings.find((r) => r.id === leftId);
      if (rec) {
        setLeftUrl(rec.video_url || "");
      }
    } else {
      setLeftUrl("");
    }
  }, [leftId, recordings]);

  useEffect(() => {
    if (rightId) {
      const rec = recordings.find((r) => r.id === rightId);
      if (rec) {
        setRightUrl(rec.video_url || "");
      }
    } else {
      setRightUrl("");
    }
  }, [rightId, recordings]);

  const collectionTypeLabel = (v: string) =>
    COLLECTION_TYPES.find((c) => c.value === v)?.label || v;

  const syncPlay = () => {
    if (leftRef.current && rightRef.current) {
      if (leftPlaying) {
        leftRef.current.pause();
        rightRef.current.pause();
        setLeftPlaying(false);
        setRightPlaying(false);
      } else {
        void leftRef.current.play()?.catch(() => {});
        void rightRef.current.play()?.catch(() => {});
        setLeftPlaying(true);
        setRightPlaying(true);
      }
    }
  };

  return (
    <div className="min-h-screen bg-[#f8f9fa]">
      <AppSidebar />
      <main className="md:ml-56 pt-14 md:pt-0">
        <div className="p-4 md:p-6">
          <div className="mb-6">
            <h1 className="text-xl md:text-2xl font-semibold text-[#1e3a5f]">视频对比</h1>
            <p className="text-sm text-gray-500 mt-1">选择同一匹马的两次采集记录进行并排对比</p>
          </div>

          {/* Selection */}
          <Card className="mb-6">
            <CardContent className="p-4">
              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-4">
                <div className="flex-1">
                  <label className="text-sm text-gray-500 mb-1 block">选择马匹</label>
                  <Select value={selectedHorse} onValueChange={setSelectedHorse}>
                    <SelectTrigger><SelectValue placeholder="选择马匹" /></SelectTrigger>
                    <SelectContent>
                      {horses.map((h) => (
                        <SelectItem key={h.id} value={h.id}>
                          {h.name} ({h.horse_number})
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="flex-1">
                  <label className="text-sm text-gray-500 mb-1 block">左侧视频</label>
                  <Select value={leftId} onValueChange={setLeftId}>
                    <SelectTrigger><SelectValue placeholder="选择采集记录" /></SelectTrigger>
                    <SelectContent>
                      {recordings.map((r) => (
                        <SelectItem key={r.id} value={r.id} disabled={r.id === rightId}>
                          {new Date(r.recorded_at).toLocaleDateString("zh-CN")} - {collectionTypeLabel(r.collection_type)}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <ArrowLeftRight className="h-5 w-5 text-gray-400 hidden sm:block mt-5" />
                <div className="flex-1">
                  <label className="text-sm text-gray-500 mb-1 block">右侧视频</label>
                  <Select value={rightId} onValueChange={setRightId}>
                    <SelectTrigger><SelectValue placeholder="选择采集记录" /></SelectTrigger>
                    <SelectContent>
                      {recordings.map((r) => (
                        <SelectItem key={r.id} value={r.id} disabled={r.id === leftId}>
                          {new Date(r.recorded_at).toLocaleDateString("zh-CN")} - {collectionTypeLabel(r.collection_type)}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Video Comparison */}
          {leftUrl && rightUrl ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Card>
                <CardContent className="p-0">
                  <div className="bg-black">
                    <video
                      ref={leftRef}
                      src={leftUrl}
                      className="w-full max-h-[400px]"
                      onPlay={() => setLeftPlaying(true)}
                      onPause={() => setLeftPlaying(false)}
                    />
                  </div>
                </CardContent>
              </Card>
              <Card>
                <CardContent className="p-0">
                  <div className="bg-black">
                    <video
                      ref={rightRef}
                      src={rightUrl}
                      className="w-full max-h-[400px]"
                      onPlay={() => setRightPlaying(true)}
                      onPause={() => setRightPlaying(false)}
                    />
                  </div>
                </CardContent>
              </Card>
              <div className="col-span-1 sm:col-span-2 flex justify-center">
                <Button onClick={syncPlay} className="gap-2">
                  {leftPlaying ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
                  同步播放/暂停
                </Button>
              </div>
            </div>
          ) : (
            <Card>
              <CardContent className="p-12 text-center text-gray-400">
                请选择马匹和两次采集记录以开始对比
              </CardContent>
            </Card>
          )}
        </div>
      </main>
    </div>
  );
}
