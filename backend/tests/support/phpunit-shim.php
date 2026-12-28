<?php
// Minimal PHPUnit stand-in so pure unit tests can run here (real PHPUnit runs them in CI).
namespace PHPUnit\Framework {
  class AssertionFailed extends \Exception {}
  abstract class TestCase {
    static int $asserts = 0;
    protected function setUp(): void {}
    private function ok($c, $m){ self::$asserts++; if(!$c) throw new AssertionFailed($m ?: 'assertion failed'); }
    public function assertTrue($v,$m=''){ $this->ok($v===true,$m ?: 'expected true'); }
    public function assertFalse($v,$m=''){ $this->ok($v===false,$m ?: 'expected false'); }
    public function assertSame($e,$a,$m=''){ $this->ok($e===$a,$m ?: 'expected '.var_export($e,true).' got '.var_export($a,true)); }
    public function assertNull($v,$m=''){ $this->ok($v===null,$m ?: 'expected null, got '.var_export($v,true)); }
    public function assertContains($n,$h,$m=''){ $this->ok(in_array($n,$h,true),$m); }
    public function assertNotContains($n,$h,$m=''){ $this->ok(!in_array($n,$h,true),$m); }
    public function assertStringContainsString($n,$h,$m=''){ $this->ok(str_contains($h,$n),$m ?: "missing $n in $h"); }
    public function assertStringStartsWith($n,$h,$m=''){ $this->ok(str_starts_with($h,$n),$m ?: "expected start $n got $h"); }
    public function assertDoesNotMatchRegularExpression($p,$s,$m=''){ $this->ok(!preg_match($p,$s),$m); }
    public function assertCount($n,$a,$m=''){ $this->ok(count($a)===$n,$m); }
    public function assertStringNotContainsString($n,$h,$m=""){ $this->ok(!str_contains($h,$n),$m ?: "unexpected $n"); }
    public function assertLessThanOrEqual($e,$a,$m=""){ $this->ok($a<=$e,$m ?: "expected <= $e got $a"); }
  }
}
namespace {
  spl_autoload_register(function($c){ if(str_starts_with($c,'App\\')){ $f=getcwd().'/app/'.str_replace('\\','/',substr($c,4)).'.php'; if(is_file($f)) require $f; }});
  $pass=0;$fail=0;
  foreach (array_slice($argv,1) as $file) {
    $before=get_declared_classes(); require $file; $new=array_diff(get_declared_classes(),$before);
    foreach ($new as $cls) { if(!is_subclass_of($cls,'PHPUnit\Framework\TestCase')) continue;
      foreach (get_class_methods($cls) as $m) { if(!str_starts_with($m,'test')) continue;
        $o=new $cls; $r=new ReflectionMethod($o,'setUp'); $r->setAccessible(true); $r->invoke($o);
        try { $o->$m(); $pass++; echo "PASS  ".(new ReflectionClass($cls))->getShortName()."::$m\n"; }
        catch (Throwable $e) { $fail++; echo "FAIL  ".(new ReflectionClass($cls))->getShortName()."::$m  -> ".$e->getMessage()."\n"; } } } }
  echo "\n$pass passed, $fail failed, ".PHPUnit\Framework\TestCase::$asserts." assertions\n"; exit($fail?1:0);
}
