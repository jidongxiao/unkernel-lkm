typedef unsigned int uint32_t;

extern uint32_t b_increment(uint32_t amount);

uint32_t c_run(void)
{
    b_increment(10);
    return b_increment(20);
}
